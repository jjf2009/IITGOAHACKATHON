import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db/index.js';
import { users } from '../db/schema/index.js';

// Generate JWT token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: '30d'
    });
};

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res) => {
    try {
        const { name, email, password, role, hostelInfo, phone } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide name, email and password'
            });
        }

        // Check if user exists
        const existingUsers = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
        if (existingUsers.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'User already exists with this email'
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user
        const [user] = await db.insert(users).values({
            name,
            email: email.toLowerCase(),
            password: hashedPassword,
            role: role || 'student',
            hostelName: hostelInfo?.hostelName || '',
            blockWing: hostelInfo?.blockWing || '',
            roomNumber: hostelInfo?.roomNumber || '',
            phone: phone || ''
        }).returning();

        // Generate token
        const token = generateToken(user.id);

        res.status(201).json({
            success: true,
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                hostelInfo: {
                    hostelName: user.hostelName,
                    blockWing: user.blockWing,
                    roomNumber: user.roomNumber
                },
                phone: user.phone
            }
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during registration',
            error: error.message
        });
    }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password'
            });
        }

        // Find user
        const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        if (!user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'Account is deactivated. Please contact support.'
            });
        }

        // Check password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Generate token
        const token = generateToken(user.id);

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                hostelInfo: {
                    hostelName: user.hostelName,
                    blockWing: user.blockWing,
                    roomNumber: user.roomNumber
                },
                phone: user.phone
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during login'
        });
    }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
    try {
        const [user] = await db.select({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            hostelName: users.hostelName,
            blockWing: users.blockWing,
            roomNumber: users.roomNumber,
            phone: users.phone,
            isActive: users.isActive,
            createdAt: users.createdAt
        }).from(users).where(eq(users.id, req.user.id));

        res.json({
            success: true,
            user: {
                ...user,
                hostelInfo: {
                    hostelName: user.hostelName,
                    blockWing: user.blockWing,
                    roomNumber: user.roomNumber
                }
            }
        });
    } catch (error) {
        console.error('GetMe error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res) => {
    try {
        const { name, phone, hostelInfo } = req.body;

        const updateFields = {};
        if (name) updateFields.name = name;
        if (phone) updateFields.phone = phone;
        if (hostelInfo) {
            if (hostelInfo.hostelName) updateFields.hostelName = hostelInfo.hostelName;
            if (hostelInfo.blockWing) updateFields.blockWing = hostelInfo.blockWing;
            if (hostelInfo.roomNumber) updateFields.roomNumber = hostelInfo.roomNumber;
        }

        const [user] = await db.update(users)
            .set(updateFields)
            .where(eq(users.id, req.user.id))
            .returning();

        res.json({
            success: true,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                hostelInfo: {
                    hostelName: user.hostelName,
                    blockWing: user.blockWing,
                    roomNumber: user.roomNumber
                },
                phone: user.phone
            }
        });
    } catch (error) {
        console.error('UpdateProfile error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error updating profile'
        });
    }
};

// @desc    Get all users (management only)
// @route   GET /api/auth/users
// @access  Private (management)
export const getUsers = async (req, res) => {
    try {
        const { role, hostel } = req.query;

        let query = db.select({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            hostelName: users.hostelName,
            blockWing: users.blockWing,
            roomNumber: users.roomNumber,
            phone: users.phone,
            isActive: users.isActive,
            createdAt: users.createdAt
        }).from(users);

        if (role) {
            query = query.where(eq(users.role, role));
        }
        if (hostel) {
            query = query.where(eq(users.hostelName, hostel));
        }

        const usersList = await query;

        res.json({
            success: true,
            count: usersList.length,
            users: usersList.map(u => ({
                ...u,
                hostelInfo: {
                    hostelName: u.hostelName,
                    blockWing: u.blockWing,
                    roomNumber: u.roomNumber
                }
            }))
        });
    } catch (error) {
        console.error('GetUsers error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};
