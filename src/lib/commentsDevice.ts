export const COMMENTS_DEVICE_KEY = 'copknow:comments-device';

const DEVICE_RE = /^[a-f0-9]{32}$/;
let memoryDeviceId: string | null = null;

function generateDeviceId(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function getCommentDeviceId(): string {
  try {
    const stored = localStorage.getItem(COMMENTS_DEVICE_KEY);
    if (stored && DEVICE_RE.test(stored)) return stored;
    const created = generateDeviceId();
    localStorage.setItem(COMMENTS_DEVICE_KEY, created);
    return created;
  } catch {
    if (!memoryDeviceId) memoryDeviceId = generateDeviceId();
    return memoryDeviceId;
  }
}
