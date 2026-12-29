const express = require('express');
const db = require('../config/db');
const { verifyToken, adminOrStaff, adminOnly } = require('../middleware/auth');

const router = express.Router();

function buildCSV(headers, rows) {
    const lines = [
        headers.join(','),
        ...rows.map(row => row.map(val => {
            const s = String(val !== undefined && val !== null ? val : '');
            return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
        }).join(','))
    ];
    return lines.join('\n');
}

// GET /api/reports/daily
router.get('/daily', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const { date } = req.query;
        const reportDate = date || new Date().toISOString().split('T')[0];

        const collections = db.prepare(`
            SELECT sc.id, sc.collection_id, sc.customer_name, sc.customer_mobile,
                   sc.sample_type, sc.total_amount, sc.collection_date, sc.collection_time,
                   s.name as collector_name,
                   COALESCE(pay.total_paid, 0) as total_paid
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE sc.collection_date = ?
            ORDER BY sc.collection_date DESC
        `).all(reportDate);

        const totalAmount = collections.reduce((sum, c) => sum + parseFloat(c.total_amount), 0);
        const totalPaid = collections.reduce((sum, c) => sum + parseFloat(c.total_paid || 0), 0);

        res.json({
            success: true,
            data: {
                type: 'daily',
                date: reportDate,
                totalCollections: collections.length,
                totalRevenue: totalAmount,
                totalPaid,
                totalPending: totalAmount - totalPaid,
                collections
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to generate daily report' });
    }
});

// GET /api/reports/weekly
router.get('/weekly', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const { from, to } = req.query;
        const end = to || new Date().toISOString().split('T')[0];
        const start = from || new Date(Date.now() - 6 * 86400000).toISOString().split('T')[0];

        const collections = db.prepare(`
            SELECT sc.id, sc.collection_id, sc.customer_name, sc.customer_mobile,
                   sc.sample_type, sc.total_amount, sc.collection_date,
                   s.name as collector_name,
                   COALESCE(pay.total_paid, 0) as total_paid
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE sc.collection_date BETWEEN ? AND ?
            ORDER BY sc.collection_date DESC
        `).all(start, end);

        const totalAmount = collections.reduce((sum, c) => sum + parseFloat(c.total_amount), 0);
        const totalPaid = collections.reduce((sum, c) => sum + parseFloat(c.total_paid || 0), 0);

        res.json({
            success: true,
            data: {
                type: 'weekly',
                from: start,
                to: end,
                totalCollections: collections.length,
                totalRevenue: totalAmount,
                totalPaid,
                totalPending: totalAmount - totalPaid,
                collections
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to generate weekly report' });
    }
});

// GET /api/reports/monthly
router.get('/monthly', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const { year, month } = req.query;
        const y = parseInt(year) || new Date().getFullYear();
        const m = parseInt(month) || new Date().getMonth() + 1;
        const startDate = `${y}-${String(m).padStart(2, '0')}-01`;
        const lastDay = new Date(y, m, 0).getDate();
        const endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        const collections = db.prepare(`
            SELECT sc.id, sc.collection_id, sc.customer_name, sc.customer_mobile,
                   sc.sample_type, sc.total_amount, sc.collection_date,
                   s.name as collector_name,
                   COALESCE(pay.total_paid, 0) as total_paid
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE sc.collection_date BETWEEN ? AND ?
            ORDER BY sc.collection_date DESC
        `).all(startDate, endDate);

        const totalAmount = collections.reduce((sum, c) => sum + parseFloat(c.total_amount), 0);
        const totalPaid = collections.reduce((sum, c) => sum + parseFloat(c.total_paid || 0), 0);

        res.json({
            success: true,
            data: {
                type: 'monthly',
                year: y,
                month: m,
                totalCollections: collections.length,
                totalRevenue: totalAmount,
                totalPaid,
                totalPending: totalAmount - totalPaid,
                collections
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to generate monthly report' });
    }
});

// GET /api/reports/collector
router.get('/collector', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const { collector_id, from, to } = req.query;
        let query = `
            SELECT s.id, s.name, s.mobile, s.email,
                   COUNT(sc.id) as collections,
                   COALESCE(SUM(sc.total_amount), 0) as revenue,
                   COALESCE(SUM(pay.total_paid), 0) as total_paid
            FROM staff s
            LEFT JOIN sample_collections sc ON sc.collector_id = s.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE 1=1
        `;
        const params = [];

        if (from) { query += ' AND sc.collection_date >= ?'; params.push(from); }
        if (to) { query += ' AND sc.collection_date <= ?'; params.push(to); }
        if (collector_id) { query += ' AND s.id = ?'; params.push(collector_id); }
        else { query += ' AND s.active = 1'; }

        query += ' GROUP BY s.id, s.name, s.mobile, s.email ORDER BY revenue DESC';

        const report = db.prepare(query).all(...params);
        res.json({ success: true, data: report });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to generate collector report' });
    }
});

// GET /api/reports/export.csv
router.get('/export.csv', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const { from, to, reportType } = req.query;
        let q = `
            SELECT sc.collection_id, sc.customer_name, sc.customer_mobile, sc.customer_email,
                   sc.sample_type, sc.collection_date, sc.collection_time, sc.total_amount,
                   s.name as collector_name,
                   COALESCE(pay.total_paid, 0) as total_paid,
                   COALESCE(sc.total_amount - COALESCE(pay.total_paid, 0), 0) as remaining
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE 1=1
        `;
        const params = [];
        if (from) { q += ' AND sc.collection_date >= ?'; params.push(from); }
        if (to) { q += ' AND sc.collection_date <= ?'; params.push(to); }
        q += ' ORDER BY sc.collection_date DESC';

        const data = db.prepare(q).all(...params);
        const csv = buildCSV(
            ['Collection ID', 'Customer Name', 'Mobile', 'Email', 'Sample Type', 'Date', 'Time', 'Total Amount', 'Collector', 'Paid', 'Remaining'],
            data.map(r => [
                r.collection_id, r.customer_name, r.customer_mobile, r.customer_email,
                r.sample_type, r.collection_date, r.collection_time,
                r.total_amount, r.collector_name, r.total_paid, r.remaining
            ])
        );

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="report.csv"`);
        res.send(csv);
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to export CSV report' });
    }
});

module.exports = router;
