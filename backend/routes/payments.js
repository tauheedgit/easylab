const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { verifyToken, adminOnly, adminOrStaff } = require('../middleware/auth');

const router = express.Router();

// GET /api/payments
router.get('/', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const { collection_id, method } = req.query;
        let query = `
            SELECT p.*, sc.collection_id as coll_code, sc.customer_name, sc.total_amount as coll_total,
                   u.name as user_name
            FROM payments p
            JOIN sample_collections sc ON p.collection_id = sc.id
            LEFT JOIN users u ON p.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (collection_id) {
            query += ' AND p.collection_id = ?';
            params.push(collection_id);
        }
        if (method) {
            query += ' AND p.method = ?';
            params.push(method);
        }

        query += ' ORDER BY p.paid_at DESC';
        const payments = db.prepare(query).all(...params);
        res.json({ success: true, data: payments });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch payments' });
    }
});

// POST /api/payments
router.post('/', verifyToken, adminOrStaff(),
    body('collectionId').isInt().withMessage('Valid collectionId is required'),
    body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be a positive number'),
    body('method').notEmpty().withMessage('Payment method is required')
);

router.post('/', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const { collectionId, amount, method, reference } = req.body;

        const collection = db.prepare('SELECT * FROM sample_collections WHERE id = ?').get(collectionId);
        if (!collection) {
            return res.status(404).json({ success: false, message: 'Collection not found' });
        }

        const totalPaidRow = db.prepare(
            'SELECT COALESCE(SUM(amount), 0) as total FROM payments WHERE collection_id = ?'
        ).get(collectionId);
        const totalPaid = parseFloat(totalPaidRow.total);
        const remaining = parseFloat(collection.total_amount) - totalPaid;

        if (parseFloat(amount) > remaining + 0.01) {
            return res.status(400).json({
                success: false,
                message: `Payment amount exceeds remaining balance. Remaining: ${remaining.toFixed(2)}`
            });
        }

        const now = new Date().toISOString();
        const result = db.prepare(
            'INSERT INTO payments (collection_id, user_id, amount, method, reference, paid_at) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(collectionId, req.user.id, parseFloat(amount).toFixed(2), method, reference || null, now);

        const newTotalPaid = totalPaid + parseFloat(amount);
        const newRemaining = Math.max(parseFloat(collection.total_amount) - newTotalPaid, 0);
        const newStatus = newRemaining <= 0.01 ? 'Paid' : 'Partially Paid';

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'payment', `Payment of ${amount} (via ${method}) for ${collection.collection_id}. New status: ${newStatus}`);

        res.status(201).json({
            success: true,
            data: {
                message: 'Payment recorded',
                payment: {
                    id: Number(result.lastInsertRowid),
                    collection_id: collectionId,
                    amount: amount,
                    method,
                    reference: reference || null,
                    total_paid: newTotalPaid,
                    remaining: newRemaining,
                    payment_status: newStatus
                }
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to record payment' });
    }
});

// PUT /api/payments/:id
router.put('/:id', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const payments = db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id);
        if (!payments) {
            return res.status(404).json({ success: false, message: 'Payment not found' });
        }

        const { method, reference } = req.body;
        db.prepare(
            `UPDATE payments SET method = ?, reference = ? WHERE id = ?`
        ).run(
            method !== undefined ? method : payments.method,
            reference !== undefined ? reference : payments.reference,
            req.params.id
        );

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'update_payment', `Updated payment ID ${req.params.id}`);

        res.json({ success: true, data: { message: 'Payment updated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update payment' });
    }
});

// DELETE /api/payments/:id (admin)
router.delete('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(req.params.id);
        if (!payment) {
            return res.status(404).json({ success: false, message: 'Payment not found' });
        }

        db.prepare('DELETE FROM payments WHERE id = ?').run(req.params.id);
        res.json({ success: true, data: { message: 'Payment deleted' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to delete payment' });
    }
});

module.exports = router;
