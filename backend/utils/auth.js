import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// Compare the password with the stored hash
export const verifyPassword=async (password, hashedPassword) => {
    return await bcrypt.compare(password, hashedPassword);
};

// Generate token after login
export const generateToken=(userId, role) => {
    return jwt.sign(
        { id: userId, role: role },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
    );
};