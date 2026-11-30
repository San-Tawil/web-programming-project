// Browser-local demo accounts. Built-in accounts use a public demo password.
const storageKey = 'aidconnect-demo-accounts';
const attachments = new Map();
export const mockAccounts = [
  {
    id: "volunteer-demo",
    role: "volunteer",
    name: "Hassan El Tawil",
    email: "hassan@example.com",
    password: "password123",
  },
  {
    id: "melissa-demo",
    role: "volunteer",
    name: "Melissa Mourad",
    email: "melissa@example.com",
    password: "password123",
  },
  {
    id: "organizations-demo",
    role: "organizations",
    name: "AidConnect Community",
    email: "team@aidconnect.example",
    password: "password123",
  },
];

export function isValidPhone(phone) {
  return /^\+?[0-9().\s-]+$/.test(phone) && /^\d{7,15}$/.test(phone.replace(/^00/, '').replace(/\D/g, ''));
}

export function isValidWebsite(website) {
  if (!/^https?:\/\/[^\s]+$/i.test(website)) return false;
  try {
    return Boolean(new URL(website).hostname);
  } catch {
    return false;
  }
}

export function findAccount(email) {
  const target = email.trim().toLowerCase();
  const account = [...mockAccounts, ...readAccounts()].find(item => item.email === target);
  return account && { ...account, ...attachments.get(account.id) };
}

function readAccounts() {
  try {
    const accounts = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(accounts) ? accounts : [];
  } catch {
    return [];
  }
}

async function passwordHash(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 600000,
  }, key, 256);
  return Array.from(new Uint8Array(bits)).join(',');
}

export async function matchesPassword(account, password) {
  return account.salt
    ? account.hash === await passwordHash(password, account.salt)
    : account.password === password;
}

export async function addAccount({
  role, name, email, password, phone = "", website = "", location = "", contactName = "", description = "", cv, photo,
}) {
  if (!isValidPassword(password)) throw new Error("Use at least 8 characters, including a letter, a number, and a special character.");
  const salt = crypto.randomUUID();
  const account = {
    id: crypto.randomUUID(),
    role,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    salt,
    hash: await passwordHash(password, salt),
    location: location.trim(),
    phone: phone.trim(),
    website: website.trim(),
    ...(role === "organizations" && {
      contactName: contactName.trim(),
      description: description.trim(),
    }),
  };
  if (findAccount(account.email)) return null;
  localStorage.setItem(storageKey, JSON.stringify([...readAccounts(), account]));
  if (cv || photo) attachments.set(account.id, { cv, photo });
  return { ...account, cv, photo };
}

// Keep the registration rule shared with the account creation boundary.
export function isValidPassword(password) {
  return password.length >= 8 && /[a-z]/i.test(password) && /[0-9]/.test(password) && /[^a-z0-9\s]/i.test(password);
}
