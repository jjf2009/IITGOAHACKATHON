import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import db from '../db/index.js';
import { users } from '../db/schema/index.js';

// Verify JWT token
export const protect = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized - no token provided'
            });
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            const [user] = await db.select({
                id: users.id,
                name: users.name,
                email: users.email,
                role: users.role,
                hostelName: users.hostelName,
                blockWing: users.blockWing,
                roomNumber: users.roomNumber,
                phone: users.phone,
                isActive: users.isActive
            }).from(users).where(eq(users.id, decoded.id));

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'User not found'
                });
            }

            if (!user.isActive) {
                return res.status(401).json({
                    success: false,
                    message: 'User account is deactivated'
                });
            }

            // Add hostelInfo for compatibility
            req.user = {
                ...user,
                hostelInfo: {
                    hostelName: user.hostelName,
                    blockWing: user.blockWing,
                    roomNumber: user.roomNumber
                }
            };
            next();
        } catch (error) {
            return res.status(401).json({
                success: false,
                message: 'Token is invalid or expired'
            });
        }
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Server error during authentication'
        });
    }
};

// Role-based access control
export const authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Role '${req.user.role}' is not authorized to access this resource`
            });
        }
        next();
    };
};
