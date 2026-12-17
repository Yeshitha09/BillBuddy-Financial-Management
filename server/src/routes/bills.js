import { Router } from 'express';
import mongoose from 'mongoose';
import {
  createBill,
  deleteBill,
  getAnalytics,
  getBillById,
  getBillSummary,
  getBills,
  getReminders,
  markBillPaid,
  markBillUnpaid,
  updateBill,
} from '../controllers/billController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validateBody } from '../middleware/validate.js';
import { createBillSchema, updateBillSchema } from '../validators/billValidators.js';

const router = Router();

router.use(requireAuth);

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: 'Invalid ID format' });
  }
  return next();
});

/**
 * Bill API
 * GET    /api/bills              — list (?category=&status=pending|paid|overdue)
 * GET    /api/bills/summary      — dashboard totals + reminders
 * GET    /api/bills/analytics    — expense analytics (?range=1m|3m|6m|12m|custom&from=&to=)
 * GET    /api/bills/reminders    — smart reminder notifications
 * GET    /api/bills/:id          — one bill
 * POST   /api/bills              — create
 * PUT    /api/bills/:id          — update
 * PATCH  /api/bills/:id/pay      — mark paid (+ next cycle for recurring)
 * PATCH  /api/bills/:id/unpay    — mark unpaid again
 * DELETE /api/bills/:id          — delete
 */
router.get('/', getBills);
router.get('/summary', getBillSummary);
router.get('/analytics', getAnalytics);
router.get('/reminders', getReminders);
router.get('/:id', getBillById);
router.post('/', validateBody(createBillSchema), createBill);
router.put('/:id', validateBody(updateBillSchema), updateBill);
router.patch('/:id/pay', markBillPaid);
router.patch('/:id/unpay', markBillUnpaid);
router.delete('/:id', deleteBill);

export default router;
