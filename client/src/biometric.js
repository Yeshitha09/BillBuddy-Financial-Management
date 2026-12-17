const BIO_KEY = 'billbuddy-webauthn';

export async function platformBiometricAvailable() {
  if (!window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function hasBiometric() {
  return Boolean(localStorage.getItem(BIO_KEY));
}

export function clearBiometric() {
  localStorage.removeItem(BIO_KEY);
}

function bytesToId(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function idToBytes(id) {
  return Uint8Array.from(atob(id), (char) => char.charCodeAt(0));
}

export async function registerBiometric() {
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'BillBuddy' },
      user: {
        id: crypto.getRandomValues(new Uint8Array(16)),
        name: 'billbuddy-local',
        displayName: 'BillBuddy',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
    },
  });
  if (!credential) throw new Error('Biometric setup was cancelled.');
  const id = bytesToId(new Uint8Array(credential.rawId));
  localStorage.setItem(BIO_KEY, id);
  return id;
}

export async function verifyBiometric() {
  const stored = localStorage.getItem(BIO_KEY);
  if (!stored) throw new Error('Biometric unlock is not set up.');
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: idToBytes(stored) }],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  if (!assertion) throw new Error('Biometric unlock was cancelled.');
  return true;
}
