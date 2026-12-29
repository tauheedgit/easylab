require('dotenv').config();
const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, '..', 'easylab.db');
const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    mobile TEXT,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','staff','user')),
    verified INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    price REAL NOT NULL DEFAULT 0,
    category TEXT,
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    mobile TEXT,
    email TEXT,
    employee_id TEXT,
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sample_collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collection_id TEXT UNIQUE NOT NULL,
    user_id INTEGER,
    customer_name TEXT NOT NULL,
    customer_mobile TEXT,
    customer_email TEXT,
    collector_id INTEGER,
    property_id INTEGER,
    sample_type TEXT,
    collection_date TEXT,
    collection_time TEXT,
    address TEXT,
    notes TEXT,
    photo_url TEXT,
    total_amount REAL DEFAULT 0,
    submitted_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (collector_id) REFERENCES staff(id)
);

CREATE TABLE IF NOT EXISTS properties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT,
    active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS collection_tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collection_id INTEGER NOT NULL,
    test_id INTEGER NOT NULL,
    test_name TEXT NOT NULL,
    test_price REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (collection_id) REFERENCES sample_collections(id),
    FOREIGN KEY (test_id) REFERENCES tests(id)
);

CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    collection_id INTEGER NOT NULL,
    user_id INTEGER,
    amount REAL NOT NULL,
    method TEXT NOT NULL DEFAULT 'Cash',
    reference TEXT,
    paid_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (collection_id) REFERENCES sample_collections(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT NOT NULL,
    details TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
);
`);

// Seed default admin
const existingAdmin = db.prepare("SELECT id FROM users WHERE email = ?").get('admin@easylab.com');
if (!existingAdmin) {
    const hashed = bcrypt.hashSync('admin123', 10);
    db.prepare("INSERT INTO users (name, email, mobile, password, role, verified) VALUES (?, ?, ?, ?, 'admin', 1)").run(
        'Admin', 'admin@easylab.com', '9999999999', hashed
    );
    console.log('Seeded default admin: admin@easylab.com / admin123');
}

// Seed some sample tests
const testCount = db.prepare("SELECT COUNT(*) as c FROM tests").get().c;
if (testCount === 0) {
    const stmt = db.prepare("INSERT INTO tests (name, description, price, category, active) VALUES (?, ?, ?, ?, 1)");
    const sampleTests = [
        ['Complete Blood Count (CBC)', 'Full panel of blood markers including hemoglobin, RBC, WBC, platelets.', 500, 'Blood'],
        ['Lipid Profile', 'Cholesterol, HDL, LDL, triglycerides measurement.', 800, 'Blood'],
        ['Blood Sugar (Fasting)', 'Fasting glucose test for diabetes screening.', 300, 'Blood'],
        ['Thyroid Function Test', 'TSH, T3, T4 levels for thyroid health assessment.', 900, 'Blood'],
        ['Liver Function Test (LFT)', 'ALT, AST, bilirubin, albumin and other liver enzymes.', 700, 'Blood'],
        ['Kidney Function Test (KFT)', 'Creatinine, urea, BUN and other kidney markers.', 650, 'Blood'],
        ['Urine Routine Analysis', 'Complete urinalysis including pH, specific gravity, proteins.', 350, 'Urine'],
        ['HbA1c Test', 'Glycated hemoglobin for long-term blood sugar monitoring.', 450, 'Blood'],
        ['Vitamin D Level', 'Serum 25-OH vitamin D measurement.', 1200, 'Blood'],
        ['Vitamin B12 Level', 'Serum B12 vitamin concentration test.', 1000, 'Blood'],
    ];
    sampleTests.forEach(t => stmt.run(...t));
    console.log(`Seeded ${sampleTests.length} sample tests`);
}

// Seed some sample staff
const staffCount = db.prepare("SELECT COUNT(*) as c FROM staff").get().c;
if (staffCount === 0) {
    const stmt = db.prepare("INSERT INTO staff (name, mobile, email, employee_id, active) VALUES (?, ?, ?, ?, 1)");
    stmt.run('Rajesh Kumar', '9876500001', 'rajesh@easylab.com', 'STF-001');
    stmt.run('Priya Sharma', '9876500002', 'priya@easylab.com', 'STF-002');
    stmt.run('Amit Verma', '9876500003', 'amit@easylab.com', 'STF-003');
    console.log('Seeded 3 sample staff members');
}

// Seed sample properties
const propCount = db.prepare("SELECT COUNT(*) as c FROM properties").get().c;
if (propCount === 0) {
    const stmt = db.prepare("INSERT INTO properties (name, address, active) VALUES (?, ?, 1)");
    stmt.run('Home Visit - Sector 21', 'Noida, UP');
    stmt.run('EasyLab Center', 'MG Road, Delhi');
    stmt.run('Corporate - TCS Office', 'Connaught Place, Delhi');
    stmt.run('Hospital - AIIMS', 'Ansari Nagar, Delhi');
    console.log('Seeded 4 sample properties');
}

module.exports = db;
