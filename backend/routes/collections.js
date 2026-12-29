const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { verifyToken, adminOnly, adminOrStaff } = require('../middleware/auth');

const router = express.Router();

function generateCollectionId() {
    const year = new Date().getFullYear();
    const row = db.prepare(
        "SELECT COUNT(*) as cnt FROM sample_collections WHERE collection_id LIKE ?"
    ).get(`COL-${year}-%`);
    const seq = String(row.cnt + 1).padStart(3, '0');
    return `COL-${year}-${seq}`;
}

// POST /api/collections (public - anyone can submit, admin can view all)
router.post('/',
    body('customer_name').trim().notEmpty().withMessage('Customer name is required')
);

router.post('/', (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, errors: errors.array().map(e => e.msg) });
        }

        const {
            customer_name, customer_mobile, customer_email,
            collector_id, property_id, sample_type, collection_date, collection_time,
            address, notes, tests, photo_url
        } = req.body;

        // Calculate total from selected tests (backend-authoritative)
        let totalAmount = 0;
        if (tests && Array.isArray(tests) && tests.length > 0) {
            const placeholders = tests.map(() => '?').join(',');
            const testRecords = db.prepare(`SELECT id, price, name FROM tests WHERE id IN (${placeholders})`).all(...tests);
            for (const t of testRecords) {
                totalAmount += parseFloat(t.price);
            }
        }

        const collectionId = generateCollectionId();
        const now = new Date().toISOString();
        // If authenticated, store user_id; otherwise NULL for guest
        const userId = req.user ? req.user.id : null;

        const result = db.prepare(
            `INSERT INTO sample_collections
             (collection_id, user_id, customer_name, customer_mobile, customer_email,
              collector_id, property_id, sample_type, collection_date, collection_time,
              address, notes, photo_url, total_amount, submitted_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
            collectionId, userId, customer_name,
            customer_mobile || null, customer_email || null,
            collector_id || null, property_id || null, sample_type || null,
            collection_date || null, collection_time || null,
            address || null, notes || null,
            photo_url || null,
            totalAmount.toFixed(2),
            now
        );

        const collectionDbId = Number(result.lastInsertRowid);

        // Insert collection_tests
        if (tests && Array.isArray(tests) && tests.length > 0) {
            const getTest = db.prepare('SELECT id, price, name FROM tests WHERE id = ?');
            const insertCT = db.prepare(
                'INSERT INTO collection_tests (collection_id, test_id, test_name, test_price) VALUES (?, ?, ?, ?)'
            );
            for (const testId of tests) {
                const t = getTest.get(testId);
                insertCT.run(collectionDbId, testId, t ? t.name : 'Unknown', t ? parseFloat(t.price) : 0);
            }
        }

        if (userId) {
            db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
                .run(userId, 'create_collection', `Created collection ${collectionId} for ${customer_name}, total: ${totalAmount}`);
        }

        res.status(201).json({
            success: true,
            data: {
                message: 'Sample collection created',
                collection: {
                    id: collectionDbId,
                    collection_id: collectionId,
                    customer_name,
                    total_amount: totalAmount
                }
            }
        });
    } catch (err) {
        console.error('Collection error:', err.message);
        res.status(500).json({ success: false, message: 'Failed to create collection' });
    }
});

// GET /api/collections
router.get('/', verifyToken, (req, res) => {
    try {
        const { startDate, endDate, collector_id, user_id, status } = req.query;
        let query = `
            SELECT sc.*, s.name as collector_name, u.name as user_name,
                pr.name as property_name, pr.address as property_address,
                COALESCE(pay.total_paid, 0) as paid_amount,
                COALESCE(sc.total_amount - COALESCE(pay.total_paid, 0), 0) as remaining_amount,
                CASE
                    WHEN COALESCE(pay.total_paid, 0) >= sc.total_amount AND sc.total_amount > 0 THEN 'Paid'
                    WHEN COALESCE(pay.total_paid, 0) > 0 THEN 'Partially Paid'
                    ELSE 'Unpaid'
                END as payment_status
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN users u ON sc.user_id = u.id
            LEFT JOIN properties pr ON sc.property_id = pr.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE 1=1
        `;
        const params = [];

        if (startDate) {
            query += ' AND sc.collection_date >= ?';
            params.push(startDate);
        }
        if (endDate) {
            query += ' AND sc.collection_date <= ?';
            params.push(endDate);
        }
        if (collector_id) {
            query += ' AND sc.collector_id = ?';
            params.push(collector_id);
        }
        if (status) {
            if (status === 'paid') {
                query += ' AND pay.total_paid >= sc.total_amount AND sc.total_amount > 0';
            } else if (status === 'partial') {
                query += ' AND pay.total_paid > 0 AND pay.total_paid < sc.total_amount';
            } else if (status === 'unpaid') {
                query += ' AND (pay.total_paid IS NULL OR pay.total_paid = 0)';
            }
        }

        // Non-admin/staff see only their own collections
        if (req.user.role === 'user') {
            query += ' AND sc.user_id = ?';
            params.push(req.user.id);
        }

        query += ' ORDER BY sc.created_at DESC';
        const collections = db.prepare(query).all(...params);

        // Attach tests to each collection
        const getTests = db.prepare('SELECT test_name, test_price FROM collection_tests WHERE collection_id = ?');
        for (const c of collections) {
            c.tests = getTests.all(c.id);
        }

        res.json({ success: true, data: collections });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch collections' });
    }
});

// GET /api/collections/export.csv (before :id so it doesn't match numeric id)
router.get('/export.csv', verifyToken, adminOrStaff(), (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let query = `
            SELECT sc.collection_id, sc.customer_name, sc.customer_mobile, sc.customer_email,
                   sc.sample_type, sc.collection_date, sc.collection_time, sc.total_amount,
                   s.name as collector_name,
                   COALESCE(pay.total_paid, 0) as total_paid
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN (
                SELECT collection_id, SUM(amount) as total_paid
                FROM payments GROUP BY collection_id
            ) pay ON pay.collection_id = sc.id
            WHERE 1=1
        `;
        const params = [];
        if (startDate) { query += ' AND sc.collection_date >= ?'; params.push(startDate); }
        if (endDate) { query += ' AND sc.collection_date <= ?'; params.push(endDate); }
        query += ' ORDER BY sc.collection_date DESC';

        const rows = db.prepare(query).all(...params);
        const csvHeader = ['Collection ID','Customer Name','Mobile','Email','Sample Type','Date','Time','Total Amount','Collector','Paid','Remaining'];
        const csvLines = [csvHeader.join(',')];
        for (const r of rows) {
            const escaped = (val) => {
                const s = String(val !== undefined && val !== null ? val : '');
                return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
            };
            csvLines.push([
                r.collection_id, escaped(r.customer_name), r.customer_mobile, r.customer_email,
                r.sample_type, r.collection_date, r.collection_time,
                r.total_amount, escaped(r.collector_name),
                r.total_paid, (parseFloat(r.total_amount) - parseFloat(r.total_paid)).toFixed(2)
            ].map(escaped).join(','));
        }

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="collections.csv"`);
        res.send(csvLines.join('\n'));
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to export collections' });
    }
});

// GET /api/collections/:id
router.get('/:id', verifyToken, (req, res) => {
    try {
        const collection = db.prepare(`
            SELECT sc.*, s.name as collector_name, u.name as user_name,
                   pr.name as property_name, pr.address as property_address
            FROM sample_collections sc
            LEFT JOIN staff s ON sc.collector_id = s.id
            LEFT JOIN users u ON sc.user_id = u.id
            LEFT JOIN properties pr ON sc.property_id = pr.id
            WHERE sc.id = ?
        `).get(req.params.id);

        if (!collection) {
            return res.status(404).json({ success: false, message: 'Collection not found' });
        }

        // Restrict non-admin to own collections
        if (req.user.role === 'user' && collection.user_id !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Access denied' });
        }

        const testItems = db.prepare('SELECT * FROM collection_tests WHERE collection_id = ?').all(collection.id);
        const payments = db.prepare('SELECT * FROM payments WHERE collection_id = ? ORDER BY paid_at DESC').all(collection.id);

        const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
        const remaining = Math.max(parseFloat(collection.total_amount) - totalPaid, 0);

        const paidAmount = totalPaid;
        const paymentStatus = remaining <= 0.01 && collection.total_amount > 0 ? 'Paid' : totalPaid > 0 ? 'Partially Paid' : 'Unpaid';

        res.json({
            success: true,
            data: {
                ...collection,
                tests: testItems,
                payments,
                paid_amount: paidAmount,
                remaining_amount: remaining,
                payment_status: paymentStatus
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to fetch collection' });
    }
});

// PUT /api/collections/:id
router.put('/:id', verifyToken, (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM sample_collections WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Collection not found' });
        }

        if (req.user.role === 'user' && existing.user_id !== req.user.id) {
            return res.status(403).json({ success: false, message: 'Access denied' });
        }

        const {
            customer_name, customer_mobile, customer_email,
            collector_id, sample_type, collection_date, collection_time,
            address, notes, photo_url, tests
        } = req.body;

        let totalAmount = parseFloat(existing.total_amount);
        if (tests && Array.isArray(tests) && tests.length > 0) {
            const placeholders = tests.map(() => '?').join(',');
            const testRecords = db.prepare(`SELECT id, price, name FROM tests WHERE id IN (${placeholders})`).all(...tests);
            totalAmount = testRecords.reduce((sum, t) => sum + parseFloat(t.price), 0);

            db.prepare('DELETE FROM collection_tests WHERE collection_id = ?').run(req.params.id);
            const insertCT = db.prepare(
                'INSERT INTO collection_tests (collection_id, test_id, test_name, test_price) VALUES (?, ?, ?, ?)'
            );
            for (const testId of tests) {
                const t = testRecords.find(r => r.id === testId);
                insertCT.run(req.params.id, testId, t ? t.name : 'Unknown', t ? parseFloat(t.price) : 0);
            }
        }

        db.prepare(
            `UPDATE sample_collections SET
             customer_name = ?, customer_mobile = ?, customer_email = ?,
             collector_id = ?, sample_type = ?, collection_date = ?, collection_time = ?,
             address = ?, notes = ?, photo_url = ?, total_amount = ?
             WHERE id = ?`
        ).run(
            customer_name || existing.customer_name,
            customer_mobile !== undefined ? customer_mobile : existing.customer_mobile,
            customer_email !== undefined ? customer_email : existing.customer_email,
            collector_id !== undefined ? collector_id : existing.collector_id,
            sample_type !== undefined ? sample_type : existing.sample_type,
            collection_date !== undefined ? collection_date : existing.collection_date,
            collection_time !== undefined ? collection_time : existing.collection_time,
            address !== undefined ? address : existing.address,
            notes !== undefined ? notes : existing.notes,
            photo_url !== undefined ? photo_url : existing.photo_url,
            totalAmount.toFixed(2),
            req.params.id
        );

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'update_collection', `Updated collection ${existing.collection_id}`);

        res.json({ success: true, data: { message: 'Collection updated' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to update collection' });
    }
});

// DELETE /api/collections/:id (admin)
router.delete('/:id', verifyToken, adminOnly(), (req, res) => {
    try {
        const existing = db.prepare('SELECT * FROM sample_collections WHERE id = ?').get(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: 'Collection not found' });
        }

        db.prepare('DELETE FROM collection_tests WHERE collection_id = ?').run(req.params.id);
        db.prepare('DELETE FROM payments WHERE collection_id = ?').run(req.params.id);
        db.prepare('DELETE FROM sample_collections WHERE id = ?').run(req.params.id);

        db.prepare('INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)')
            .run(req.user.id, 'delete_collection', `Deleted collection ${existing.collection_id}`);

        res.json({ success: true, data: { message: 'Collection deleted' } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Failed to delete collection' });
    }
});

module.exports = router;
