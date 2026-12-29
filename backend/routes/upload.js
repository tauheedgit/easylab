const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../config/db');

const router = express.Router();

const uploadDir = path.join(__dirname, '..', 'uploads', 'photos');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
        cb(null, `photo-${uniqueSuffix}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (extname && mimetype) {
        return cb(null, true);
    }
    cb(new Error('Only image files (jpeg, jpg, png, webp, gif) are allowed'));
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});

// POST /api/upload (public - anyone can upload)
router.post('/', upload.single('photo'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        const { collection_id } = req.body;
        const fileUrl = `/uploads/photos/${req.file.filename}`;

        if (collection_id) {
            db.prepare('UPDATE sample_collections SET photo_url = ? WHERE id = ?').run(fileUrl, collection_id);
        }

        res.status(201).json({
            success: true,
            data: {
                message: 'Photo uploaded successfully',
                url: fileUrl,
                filename: req.file.filename,
                size: req.file.size
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Upload failed. Please try again.' });
    }
});

module.exports = router;
