const express = require('express');
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/auth');

const router = express.Router();

// Create table on demand
db.exec(`
CREATE TABLE IF NOT EXISTS properties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT,
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
)
`);

// GET /api/properties (public - for dropdown)
router.get('/', (req, res) => {
    try {
        const { active } = req.query;
        let query = 'SELECT * FROM properties WHERE 1=1';
        if (active === 'true') query += ' AND active = 1';
        query += ' ORDER BY name';
        const props = db.prepare(query).all();
        res.json({ success: true, data: props });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch properties' });
    }
});

// POST /api/properties (admin)
router.post('/', verifyToken, adminOnly(), (req, res) => {
    try {
        const { name, address, active } = req.body;
        if (!name) {
            return res.status(400).json({ success: false, message: 'Property name is required' });
        }
        const result = db.prepare(
            'INSERT INTO properties (name, address, active) VALUES (?, ?, ?)'
        ).run(name, address || null, active !== undefined ? (active ? 1 : 0) : 1);

        res.status(201).json({ success: true, data: { message: 'Property added', id: Number(result.lastInsertRowid) } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to add property' });
    }
});

// PUT /api/properties/:id (admin)
router.put('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Property not found' });
        }
        const { name, address, active } = req.body;
        db.prepare('UPDATE properties SET name = ?, address = ?, active = ? WHERE id = ?').run(
            name || existing.name,
            address !== undefined ? address : existing.address,
            active !== undefined ? (active ? 1 : 0) : existing.active,
            req.params.id
        );
        res.json({ success: true, data: { message: 'Property updated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update property' });
    }
});

// DELETE /api/properties/:id (admin - soft delete)
router.delete('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM properties WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Property not found' });
        }
        db.prepare('UPDATE properties SET active = 0 WHERE id = ?').run(req.params.id);
        res.json({ success: true, data: { message: 'Property deactivated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to deactivate property' });
    }
});

module.exports = router;
