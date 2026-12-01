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

export function isValidPassword(password) {
  return password.length >= 8
    && new TextEncoder().encode(password).length <= 72
    && /[a-z]/i.test(password)
    && /[0-9]/.test(password)
    && /[^a-z0-9\s]/i.test(password);
}