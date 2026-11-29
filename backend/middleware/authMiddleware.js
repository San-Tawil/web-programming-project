import jwt from 'jsonwebtoken';

export const authMiddleware=(req, res, next) => {
    const authHeader=req.headers.authorization;

    //check if the token was sent
    if (!authHeader||!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            message: 'Authentication required'
        });
    }
    const token=authHeader.split(' ')[1];
    //verify the token
    try {
        req.user=jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        return res.status(401).json({
            message: 'Invalid or expired token'
        });
    }

    next();
};