import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    bill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bill',
      default: null,
    },
    dedupeKey: {
      type: String,
      required: true,
    },
    kind: {
      type: String,
      enum: ['upcoming', 'due_today', 'overdue', 'payment', 'subscription', 'system'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      maxlength: 140,
    },
    body: {
      type: String,
      required: true,
      maxlength: 400,
    },
    readAt: {
      type: Date,
      default: null,
    },
    clearedAt: {
      type: Date,
      default: null,
    },
    smsSentAt: {
      type: Date,
      default: null,
    },
    smsAttemptAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false }
);

notificationSchema.index({ user: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ user: 1, clearedAt: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
