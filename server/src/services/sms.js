import { env } from '../config/env.js';

function digits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

/** Indian numbers are stored as +91XXXXXXXXXX. Gateways want E.164 or digits. */
export function toE164(phone) {
  const number = digits(phone);
  if (number.length === 10) return `+91${number}`;
  if (number.length === 12 && number.startsWith('91')) return `+${number}`;
  if (number.length >= 11 && number.length <= 15) return `+${number}`;
  return '';
}

export function twilioReady() {
  return Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM);
}

export function msg91Ready() {
  return Boolean(env.MSG91_AUTH_KEY && env.MSG91_SENDER);
}

export function smsConfigured() {
  return twilioReady() || msg91Ready();
}

async function sendTwilio(to, text) {
  const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        To: to,
        From: env.TWILIO_FROM,
        Body: text,
      }),
    }
  );
  if (!response.ok) {
    console.error('Text message was not accepted:', response.status);
    return false;
  }
  return true;
}

async function sendMsg91(to, text) {
  const mobile = digits(to);
  const payload = {
    sender: env.MSG91_SENDER,
    route: '4',
    country: '91',
    sms: [{ message: text, to: [mobile] }],
  };
  if (env.MSG91_TEMPLATE_ID) payload.template_id = env.MSG91_TEMPLATE_ID;

  const response = await fetch('https://control.msg91.com/api/v5/sms/send', {
    method: 'POST',
    headers: {
      authkey: env.MSG91_AUTH_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    console.error('Text message was not accepted:', response.status);
    return false;
  }
  return true;
}

export async function sendSms(phone, text) {
  const to = toE164(phone);
  if (!to) return false;
  const message = String(text || '').slice(0, 320);
  if (twilioReady()) return sendTwilio(to, message);
  if (msg91Ready()) return sendMsg91(to, message);
  return false;
}
