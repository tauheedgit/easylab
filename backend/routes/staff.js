const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /api/staff (admin)
router.get('/', verifyToken, adminOnly(), (req, res) => {
    try {
        const { active, search } = req.query;
        let query = 'SELECT * FROM staff WHERE 1=1';
        const params = [];

        if (active !== undefined) {
            query += ' AND active = ?';
            params.push(active === 'true' ? 1 : 0);
        }
        if (search) {
            query += ' AND (name LIKE ? OR mobile LIKE ? OR email LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        query += ' ORDER BY created_at DESC';
        const staff = db.prepare(query).all(...params);
        res.json({ success: true, data: staff });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch staff' });
    }
});

// GET /api/staff/all (public - for collector dropdown)
router.get('/all', (req, res) => {
    try {
        const staff = db.prepare('SELECT id, name FROM staff WHERE active = 1 ORDER BY name').all();
        res.json({ success: true, data: staff });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch staff' });
    }
});

// GET /api/staff/:id (admin)
router.get('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const staff = db.prepare('SELECT * FROM staff WHERE id = ?').get(req.params.id);
        if (!staff) {
            return res.status(404).json({ success: false, message: 'Staff member not found' });
        }
        res.json({ success: true, data: staff });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch staff member' });
    }
});

// POST /api/staff (admin)
router.post('/', verifyToken, adminOnly(),
    body('name').trim().notEmpty().withMessage('Name is required')
);

router.post('/', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const { name, mobile, email, employee_id, active } = req.body;
        const result = db.prepare(
            'INSERT INTO staff (name, mobile, email, employee_id, active) VALUES (?, ?, ?, ?, ?)'
        ).run(name, mobile || null, email || null, employee_id || null, active !== undefined ? (active ? 1 : 0) : 1);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'create_staff', `Added staff member: ${name} (ID: ${result.lastInsertRowid})`);

        res.status(201).json({ success: true, data: { message: 'Staff member added', staffId: Number(result.lastInsertRowid) } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to add staff member' });
    }
});

// PUT /api/staff/:id (admin)
router.put('/:id', verifyToken, adminOnly(),
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty')
);

router.put('/:id', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const existing = db.prepare('SELECT * FROM staff WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Staff member not found' });
        }

        const { name, mobile, email, employee_id, active } = req.body;
        db.prepare(
            `UPDATE staff SET name = ?, mobile = ?, email = ?, employee_id = ?, active = ? WHERE id = ?`
        ).run(
            name || existing.name,
            mobile !== undefined ? mobile : existing.mobile,
            email !== undefined ? email : existing.email,
            employee_id !== undefined ? employee_id : existing.employee_id,
            active !== undefined ? (active ? 1 : 0) : existing.active,
            req.params.id
        );

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'update_staff', `Updated staff member ID ${req.params.id}`);

        res.json({ success: true, data: { message: 'Staff member updated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update staff member' });
    }
});

// DELETE /api/staff/:id (admin - soft delete)
router.delete('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM staff WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Staff member not found' });
        }

        db.prepare('UPDATE staff SET active = 0 WHERE id = ?').run(req.params.id);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'delete_staff', `Deactivated staff member: ${existing.name}`);

        res.json({ success: true, data: { message: 'Staff member deactivated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to deactivate staff member' });
    }
});

module.exports = router;
