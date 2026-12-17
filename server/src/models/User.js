import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    resetTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    resetTokenExpires: {
      type: Date,
      default: null,
      select: false,
    },
    notificationPrefs: {
      enabled: { type: Boolean, default: true },
      dueReminders: { type: Boolean, default: true },
      overdueReminders: { type: Boolean, default: true },
      paymentReminders: { type: Boolean, default: true },
      subscriptionReminders: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: false },
      smsEnabled: { type: Boolean, default: true },
      reminderTime: { type: String, default: '09:00' },
      timezone: { type: String, default: 'Asia/Kolkata' },
    },
  },
  { timestamps: true, versionKey: false }
);

export const User = mongoose.model('User', userSchema);
