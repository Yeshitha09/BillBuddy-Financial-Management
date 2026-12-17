import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const bearer = header.startsWith('Bearer ') ? header.slice(7) : '';
    const token = req.cookies?.billbuddy_token || bearer;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Please log in to continue.' });
    }

    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (!payload?.sub || typeof payload.sub !== 'string') {
      return res.status(401).json({ success: false, message: 'Please log in to continue.' });
    }
    const user = await User.findById(payload.sub);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Please log in to continue.' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Your session has ended. Please log in again.' });
  }
}
