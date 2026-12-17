/** Normalize an Indian mobile number to +91XXXXXXXXXX, or return null. */
export function normalizeIndianPhone(input) {
  const digits = String(input || '').replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('91') && local.length === 12) local = local.slice(2);
  if (local.startsWith('0') && local.length === 11) local = local.slice(1);
  if (!/^[6-9]\d{9}$/.test(local)) return null;
  return `+91${local}`;
}
