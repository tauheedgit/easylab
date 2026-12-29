const express = require('express');
const db = require('../config/db');
const { verifyToken, adminOnly, adminOrStaff } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard/admin
router.get('/admin', verifyToken, adminOnly(), (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];

        const totalUsers = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;
        const totalTests = db.prepare('SELECT COUNT(*) as cnt FROM tests WHERE active = 1').get().cnt;
        const totalCollections = db.prepare('SELECT COUNT(*) as cnt FROM sample_collections').get().cnt;
        const todayCollections = db.prepare('SELECT COUNT(*) as cnt FROM sample_collections WHERE collection_date = ?').get(today).cnt;

        const revenueRow = db.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM payments').get();
        const totalRevenue = parseFloat(revenueRow.total);

        const totalAmountRow = db.prepare('SELECT COALESCE(SUM(total_amount), 0) as total FROM sample_collections').get();
        const totalPending = Math.max(parseFloat(totalAmountRow.total) - totalRevenue, 0);

        const recentActivity = db.prepare(
            `SELECT al.*, u.name as user_name
             FROM activity_logs al
             LEFT JOIN users u ON al.user_id = u.id
             ORDER BY al.created_at DESC LIMIT 20`
        ).all();

        res.json({
            success: true,
            data: {
                totalUsers,
                totalTests,
                totalCollections,
                todayCollections,
                totalRevenue,
                totalPaid: totalRevenue,
                totalPending,
                totalAmount: parseFloat(totalAmountRow.total),
                recentActivity
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch dashboard' });
    }
});

// GET /api/dashboard/user
router.get('/user', verifyToken, (req, res) => {
    try {
        if (req.user.role === 'admin') {
            // redirect to admin
            return res.redirect('/dashboard/admin');
        }

        const userId = req.user.id;

        const totalTests = db.prepare(
            'SELECT COUNT(*) as cnt FROM sample_collections WHERE user_id = ?'
        ).get(userId).cnt;

        const amountsRow = db.prepare(
            'SELECT COALESCE(SUM(total_amount), 0) as total FROM sample_collections WHERE user_id = ?'
        ).get(userId);
        const totalAmount = parseFloat(amountsRow.total);

        const paidRow = db.prepare(
            `SELECT COALESCE(SUM(p.amount), 0) as total
             FROM payments p
             JOIN sample_collections sc ON p.collection_id = sc.id
             WHERE sc.user_id = ?`
        ).get(userId);
        const totalPaid = parseFloat(paidRow.total);

        const totalRemaining = Math.max(totalAmount - totalPaid, 0);

        const collections = db.prepare(`
            SELECT sc.*, s.name as collector_name,
                COALESCE(pay.total_paid, 0) as paid_amount,
                COALESCE(sc.total_amount - COALESCE(pay.total_paid, 0), 0) as remaining_amount,
                CASE
                    WHEN COALESCE(pay.total_paid, 0) >= sc.total_amount AND sc.total_amount > 0 THEN 'Paid'
                    WHEN COALESCE(pay.total_paid, 0) > 0 THEN 'Partially Paid'
                    ELSE 'Unpaid'
                END as payment_status
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE sc.user_id = ?
            ORDER BY sc.created_at DESC
        `).all(userId);

        res.json({
            success: true,
            data: {
                totalTests,
                totalAmount,
                totalPaid,
                totalRemaining,
                collections
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch dashboard' });
    }
});

module.exports = router;
