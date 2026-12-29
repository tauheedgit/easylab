const express = require('express');
const db = require('../config/db');
const { verifyToken, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /api/users (admin)
router.get('/', verifyToken, adminOnly(), (req, res) => {
    try {
        const { role, search } = req.query;
        let query = 'SELECT id, name, email, mobile, role, verified, created_at FROM users WHERE 1=1';
        const params = [];

        if (role) {
            query += ' AND role = ?';
            params.push(role);
        }
        if (search) {
            query += ' AND (name LIKE ? OR email LIKE ? OR mobile LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        query += ' ORDER BY created_at DESC';
        const users = db.prepare(query).all(...params);
        res.json({ success: true, data: users });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch users' });
    }
});

// GET /api/users/:id (admin)
router.get('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const user = db.prepare(
            'SELECT id, name, email, mobile, role, verified, created_at FROM users WHERE id = ?'
        ).get(req.params.id);

        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const totalCollections = db.prepare(
            'SELECT COUNT(*) as cnt FROM sample_collections WHERE user_id = ?'
        ).get(user.id).cnt;

        const totalPayments = db.prepare(
            `SELECT COALESCE(SUM(p.amount), 0) as total
             FROM payments p
             JOIN sample_collections sc ON p.collection_id = sc.id
             WHERE sc.user_id = ?`
        ).get(user.id).total;

        const collections = db.prepare(
            `SELECT sc.id, sc.collection_id, sc.collection_date, sc.total_amount,
                    COALESCE(pay.total_paid, 0) as paid_amount
             FROM sample_collections sc
             LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
             ) pay ON pay.collection_id = sc.id
             WHERE sc.user_id = ?
             ORDER BY sc.created_at DESC`
        ).all(user.id);

        const payments = db.prepare(
            `SELECT p.* FROM payments p
             JOIN sample_collections sc ON p.collection_id = sc.id
             WHERE sc.user_id = ?
             ORDER BY p.paid_at DESC`
        ).all(user.id);

        res.json({
            success: true,
            data: {
                ...user,
                total_collections: totalCollections,
                total_payments: parseFloat(totalPayments),
                collections,
                payments
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch user' });
    }
});

// PUT /api/users/:id/role (admin)
router.put('/:id/role', verifyToken, adminOnly(), (req, res) => {
    try {
        const { role } = req.body;
        if (!['admin', 'staff', 'user'].includes(role)) {
            return res.status(400).json({ success: false, message: 'Invalid role. Must be admin, staff, or user.' });
        }

        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'change_user_role', `Changed role of user ${user.name} to ${role}`);

        res.json({ success: true, data: { message: `Role updated to ${role}` } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update user role' });
    }
});

// PUT /api/users/:id (admin)
router.put('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const { name, mobile, email, verified } = req.body;
        db.prepare(
            'UPDATE users SET name = ?, mobile = ?, email = ?, verified = ? WHERE id = ?'
        ).run(
            name || user.name,
            mobile !== undefined ? mobile : user.mobile,
            email !== undefined ? email : user.email,
            verified !== undefined ? (verified ? 1 : 0) : user.verified,
            req.params.id
        );

        res.json({ success: true, data: { message: 'User updated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update user' });
    }
});

// DELETE /api/users/:id (admin - soft delete)
router.delete('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        if (parseInt(req.params.id) === req.user.id) {
            return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
        }

        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        db.prepare('UPDATE users SET role = ?, verified = 0 WHERE id = ?').run('user', req.params.id);
        db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?')
            .run(`${user.name}_deleted_${Date.now()}`, `${user.email}_deleted_${Date.now()}`, req.params.id);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'delete_user', `Deactivated user: ${user.name}`);

        res.json({ success: true, data: { message: 'User deactivated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to deactivate user' });
    }
});

module.exports = router;
