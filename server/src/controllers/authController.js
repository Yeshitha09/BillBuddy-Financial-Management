import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { Bill } from '../models/Bill.js';
import { User } from '../models/User.js';
import { normalizeIndianPhone } from '../utils/phone.js';

const RESET_MS = 30 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_FAIL_MAX = 8;
const loginFailures = new Map();
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('billbuddy-timing-pad', 12);

function loginKey(identifier) {
  return String(identifier || '').trim().toLowerCase();
}

function loginIsLocked(key) {
  const entry = loginFailures.get(key);
  if (!entry) return false;
  if (Date.now() - entry.start > LOGIN_WINDOW_MS) {
    loginFailures.delete(key);
    return false;
  }
  return entry.count >= LOGIN_FAIL_MAX;
}

function recordLoginFailure(key) {
  const now = Date.now();
  const entry = loginFailures.get(key);
  if (!entry || now - entry.start > LOGIN_WINDOW_MS) {
    loginFailures.set(key, { count: 1, start: now });
    return;
  }
  entry.count += 1;
}

function cookieBase() {
  // Vercel and Render are different sites. A Lax cookie is not sent on those API calls.
  const hosted = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: hosted ? 'none' : 'lax',
    secure: hosted,
    path: '/',
  };
}

function publicUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
  };
}

function signToken(userId, rememberMe) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    expiresIn: rememberMe ? '30d' : '12h',
    algorithm: 'HS256',
  });
}

function setAuthCookie(res, token, rememberMe) {
  res.cookie('billbuddy_token', token, {
    ...cookieBase(),
    maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie('billbuddy_token', cookieBase());
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function sendResetEmail(user, resetUrl) {
  if (!env.SMTP_HOST) return false;
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT || 587,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: env.SMTP_FROM || env.SMTP_USER,
    to: user.email,
    subject: 'Reset your BillBuddy password',
    text: `Reset your BillBuddy password using this link. It expires in 30 minutes.\n\n${resetUrl}\n\nIf you did not ask for this, you can ignore this email.`,
  });
  return true;
}

export const signup = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password } = req.body;
  const normalizedEmail = email.toLowerCase();

  const existing = await User.findOne({ $or: [{ email: normalizedEmail }, { phone }] });
  if (existing?.email === normalizedEmail) {
    return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
  }
  if (existing?.phone === phone) {
    return res.status(409).json({ success: false, message: 'An account with this phone number already exists.' });
  }

  const isFirstUser = (await User.countDocuments()) === 0;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ fullName, email: normalizedEmail, phone, passwordHash });

  if (isFirstUser) {
    await Bill.updateMany({ $or: [{ owner: { $exists: false } }, { owner: null }] }, { owner: user._id });
  }

  const token = signToken(user._id, true);
  setAuthCookie(res, token, true);
  return res.status(201).json({ success: true, data: publicUser(user) });
});

export const login = asyncHandler(async (req, res) => {
  const { identifier, password, rememberMe } = req.body;
  const email = identifier.includes('@') ? identifier.toLowerCase() : '';
  const phone = email ? null : normalizeIndianPhone(identifier);
  if (!email && !phone) {
    return res.status(400).json({ success: false, message: 'Enter a valid email address or Indian mobile number.' });
  }

  const key = loginKey(email || phone);
  if (loginIsLocked(key)) {
    return res.status(429).json({
      success: false,
      message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    });
  }

  const user = await User.findOne(email ? { email } : { phone }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash || DUMMY_PASSWORD_HASH);
  if (!user || !matches) {
    recordLoginFailure(key);
    return res.status(401).json({ success: false, message: 'Email, phone, or password is incorrect.' });
  }

  loginFailures.delete(key);
  const token = signToken(user._id, rememberMe);
  setAuthCookie(res, token, rememberMe);
  return res.status(200).json({ success: true, data: publicUser(user) });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ success: true, message: 'Logged out.' });
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: publicUser(req.user) });
});

export const updateMe = asyncHandler(async (req, res) => {
  const updates = {};
  if (req.body.fullName) updates.fullName = req.body.fullName.trim();
  if (req.body.email) updates.email = req.body.email.toLowerCase().trim();
  if (req.body.phone) {
    const phone = normalizeIndianPhone(req.body.phone);
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Enter a valid 10-digit Indian mobile number.' });
    }
    updates.phone = phone;
  }

  if (updates.email) {
    const taken = await User.findOne({ email: updates.email, _id: { $ne: req.user._id } });
    if (taken) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
  }
  if (updates.phone) {
    const taken = await User.findOne({ phone: updates.phone, _id: { $ne: req.user._id } });
    if (taken) {
      return res.status(409).json({ success: false, message: 'An account with this phone number already exists.' });
    }
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
  res.status(200).json({ success: true, data: publicUser(user) });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const user = await User.findOne({ email }).select('+resetTokenHash +resetTokenExpires');
  const generic = {
    success: true,
    message: 'If an account exists for that email, password reset instructions have been sent.',
  };
  if (!user) return res.status(200).json(generic);

  const token = crypto.randomBytes(32).toString('hex');
  await User.updateOne(
    { _id: user._id },
    { resetTokenHash: hashToken(token), resetTokenExpires: new Date(Date.now() + RESET_MS) }
  );

  const resetUrl = `${env.APP_URL}/?reset=${token}`;
  let emailed = false;
  try {
    emailed = await sendResetEmail(user, resetUrl);
  } catch (error) {
    console.error('Password reset email failed:', error.message);
  }

  const payload = { ...generic };
  if (!emailed && env.NODE_ENV !== 'production') {
    payload.message = 'Email is not set up, so you can choose a new password on this screen.';
    payload.resetUrl = resetUrl;
  }
  return res.status(200).json(payload);
});

export const resetPassword = asyncHandler(async (req, res) => {
  const tokenHash = hashToken(req.body.token);
  const user = await User.findOne({
    resetTokenHash: tokenHash,
    resetTokenExpires: { $gt: new Date() },
  }).select('+passwordHash +resetTokenHash +resetTokenExpires');

  if (!user) {
    return res.status(400).json({ success: false, message: 'This reset link is invalid or has expired.' });
  }

  user.passwordHash = await bcrypt.hash(req.body.password, 12);
  user.resetTokenHash = null;
  user.resetTokenExpires = null;
  await user.save();

  clearAuthCookie(res);
  return res.status(200).json({ success: true, message: 'Password updated. Please log in.' });
});
