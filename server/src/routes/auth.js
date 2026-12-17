import { Router } from 'express';
import {
  forgotPassword,
  login,
  logout,
  me,
  resetPassword,
  signup,
  updateMe,
} from '../controllers/authController.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody } from '../middleware/validate.js';
import {
  forgotSchema,
  loginSchema,
  resetSchema,
  signupSchema,
  updateProfileSchema,
} from '../validators/authValidators.js';

const router = Router();

const authAttemptLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many attempts. Please wait a few minutes and try again.',
});
const resetEmailLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many reset requests. Please wait a few minutes and try again.',
});

router.post('/signup', authAttemptLimit, validateBody(signupSchema), signup);
router.post('/login', authAttemptLimit, validateBody(loginSchema), login);
router.post('/logout', logout);
router.post('/forgot-password', resetEmailLimit, validateBody(forgotSchema), forgotPassword);
router.post('/reset-password', authAttemptLimit, validateBody(resetSchema), resetPassword);
router.get('/me', requireAuth, me);
router.put('/me', requireAuth, validateBody(updateProfileSchema), updateMe);

export default router;
