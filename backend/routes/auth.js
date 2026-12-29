const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');

const router = express.Router();

// POST /api/auth/signup
router.post('/signup',
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('mobile').optional().isLength({ min: 10, max: 15 }).withMessage('Valid mobile number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
);

router.post('/signup', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const { name, email, mobile, password } = req.body;

        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
        if (existing) {
            return res.status(400).json({ success: false, message: 'Email already registered' });
        }

        const hashedPassword = bcrypt.hashSync(password, 10);
        const result = db.prepare(
            'INSERT INTO users (name, email, mobile, password, role, verified) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(name, email, mobile || null, hashedPassword, 'user', 0);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(result.lastInsertRowid, 'signup', `User ${name} registered with email ${email}`);

        res.status(201).json({ success: true, data: { message: 'Signup successful', userId: Number(result.lastInsertRowid) } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Signup failed. Please try again.' });
    }
});

// POST /api/auth/login
router.post('/login',
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required')
);

router.post('/login', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const { email, password } = req.body;

        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const isMatch = bcrypt.compareSync(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role, name: user.name },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRE || '7d' }
        );

        res.json({
            success: true,
            data: {
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    mobile: user.mobile,
                    role: user.role,
                    verified: !!user.verified
                }
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Login failed. Please try again.' });
    }
});

// POST /api/auth/forgot-password
router.post('/forgot-password',
    body('email').isEmail().withMessage('Valid email is required')
);

router.post('/forgot-password', (req, res) => {
    try {
        const { email } = req.body;
        res.json({
            success: true,
            data: { message: 'If an account exists with that email, a reset link will be sent.' }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Service temporarily unavailable.' });
    }
});

// GET /api/auth/me
router.get('/me', (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader) {
            return res.status(401).json({ success: false, message: 'No token provided' });
        }

        const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : authHeader;
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = db.prepare('SELECT id, name, email, mobile, role, verified, created_at FROM users WHERE id = ?').get(decoded.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, data: user });
    } catch (err) {
        res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
});

module.exports = router;
