const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /api/tests (public - so homepage can show tests without login)
router.get('/', (req, res) => {
    try {
        const { category, active, search } = req.query;
        let query = 'SELECT * FROM tests WHERE 1=1';
        const params = [];

        if (category) {
            query += ' AND category = ?';
            params.push(category);
        }
        if (active !== undefined) {
            query += ' AND active = ?';
            params.push(active === 'true' ? 1 : 0);
        }
        if (search) {
            query += ' AND (name LIKE ? OR category LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        query += ' ORDER BY created_at DESC';
        const tests = db.prepare(query).all(...params);
        res.json({ success: true, data: tests });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch tests' });
    }
});

// GET /api/tests/:id
router.get('/:id', (req, res) => {
    try {
        const test = db.prepare('SELECT * FROM tests WHERE id = ?').get(req.params.id);
        if (!test) {
            return res.status(404).json({ success: false, message: 'Test not found' });
        }
        res.json({ success: true, data: test });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch test' });
    }
});

// POST /api/tests (admin)
router.post('/', verifyToken, adminOnly(),
    body('name').trim().notEmpty().withMessage('Test name is required'),
    body('price').isFloat({ min: 0 }).withMessage('Price must be a non-negative number')
);

router.post('/', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const { name, description, price, category, active } = req.body;
        const result = db.prepare(
            'INSERT INTO tests (name, description, price, category, active) VALUES (?, ?, ?, ?, ?)'
        ).run(name, description || null, price, category || null, active !== undefined ? (active ? 1 : 0) : 1);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'create_test', `Created test: ${name} (ID: ${result.lastInsertRowid})`);

        res.status(201).json({ success: true, data: { message: 'Test created', testId: Number(result.lastInsertRowid) } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to create test' });
    }
});

// PUT /api/tests/:id (admin)
router.put('/:id', verifyToken, adminOnly(),
    body('name').optional().trim().notEmpty().withMessage('Test name cannot be empty')
);

router.put('/:id', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const existing = db.prepare('SELECT * FROM tests WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Test not found' });
        }

        const { name, description, price, category, active } = req.body;
        const result = db.prepare(
            `UPDATE tests SET name = ?, description = ?, price = ?, category = ?, active = ? WHERE id = ?`
        ).run(
            name || existing.name,
            description !== undefined ? description : existing.description,
            price !== undefined ? price : existing.price,
            category !== undefined ? category : existing.category,
            active !== undefined ? (active ? 1 : 0) : existing.active,
            req.params.id
        );

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'update_test', `Updated test ID ${req.params.id}`);

        res.json({ success: true, data: { message: 'Test updated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update test' });
    }
});

// DELETE /api/tests/:id (admin)
router.delete('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM tests WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Test not found' });
        }

        db.prepare('DELETE FROM tests WHERE id = ?').run(req.params.id);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'delete_test', `Deleted test ID ${req.params.id}: ${existing.name}`);

        res.json({ success: true, data: { message: 'Test deleted' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to delete test' });
    }
});

module.exports = router;
