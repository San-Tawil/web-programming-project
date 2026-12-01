export const isValidEmail = (email) =>
    typeof email === 'string' &&
    email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

export const isValidPassword = (password) =>
    typeof password === 'string' &&
    password.length >= 8 &&
    Buffer.byteLength(password, 'utf8') <= 72 &&
    /[a-z]/i.test(password) &&
    /[0-9]/.test(password) &&
    /[^a-z0-9\s]/i.test(password);

export const isValidPhone = (phone) =>
    typeof phone === 'string' &&
    /^\+?[0-9().\s-]+$/.test(phone) &&
    /^\d{7,15}$/.test(phone.replace(/^00/, '').replace(/\D/g, ''));

export const isValidWebsite = (website) => {
    if (typeof website !== 'string' || !/^https?:\/\/[^\s]+$/i.test(website)) return false;
    try {
        return Boolean(new URL(website).hostname);
    } catch {
        return false;
    }
};