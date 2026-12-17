import mongoose from 'mongoose';
import { RECURRENCE_OPTIONS } from '../utils/recurrence.js';

/**
 * A bill you need to pay (rent, electricity, WiFi, EMI, etc.).
 * Status "overdue" is computed when listing if dueDate is past and still pending —
 * bills are NEVER auto-marked paid when the due date passes.
 */
const paymentHistorySchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    paidAt: {
      type: Date,
      required: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
  },
  { _id: true }
);

const billSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [40, 'Category cannot exceed 40 characters'],
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'paid'],
        message: '{VALUE} is not a valid status',
      },
      default: 'pending',
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters'],
      default: '',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    /** Optional extra alarm, in addition to the 7-, 3-, 1-day and due-date reminders. */
    customReminderAt: {
      type: Date,
      default: null,
    },
    /** none = one-time payment */
    recurrence: {
      type: String,
      enum: {
        values: RECURRENCE_OPTIONS,
        message: '{VALUE} is not a valid recurrence',
      },
      default: 'none',
    },
    /** Original day-of-month for month-end clamping (e.g. 31). */
    anchorDay: {
      type: Number,
      min: 1,
      max: 31,
      default: null,
    },
    /** Groups cycles of the same recurring bill. */
    seriesId: {
      type: String,
      default: null,
      index: true,
    },
    /** Account that owns this bill. Older records are claimed by the first signup. */
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    paymentHistory: {
      type: [paymentHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

billSchema.index({ owner: 1, dueDate: 1, status: 1 });
billSchema.index({ dueDate: 1, status: 1 });
billSchema.index({ category: 1 });
billSchema.index({ seriesId: 1, dueDate: 1 });

export const Bill = mongoose.model('Bill', billSchema);
