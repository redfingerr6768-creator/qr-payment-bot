const db = require('better-sqlite3')('database.sqlite', { verbose: console.log });
db.pragma('journal_mode = WAL');
const crypto = require('crypto');

function initDb() {
    const createTableLinks = `
        CREATE TABLE IF NOT EXISTS links (
            id TEXT PRIMARY KEY,
            original_url TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `;
    db.exec(createTableLinks);

    const createTableTx = `
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            amount INTEGER NOT NULL,
            status TEXT DEFAULT 'pending', -- pending, paid
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            telegram_chat_id TEXT,
            telegram_user_name TEXT
        );
    `;
    db.exec(createTableTx);

    // Migration for existing tables
    try { db.prepare("ALTER TABLE transactions ADD COLUMN telegram_chat_id TEXT").run(); } catch (e) { }
    try { db.prepare("ALTER TABLE transactions ADD COLUMN telegram_user_name TEXT").run(); } catch (e) { }
    const createTableConfig = `
        CREATE TABLE IF NOT EXISTS user_configs (
            telegram_chat_id TEXT PRIMARY KEY,
            qris_payload TEXT
        );
    `;
    db.exec(createTableConfig);

    // E-Commerce Tables
    const createCategories = `
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            slug TEXT UNIQUE
        );
    `;
    db.exec(createCategories);

    const createProducts = `
        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            price INTEGER NOT NULL,
            category_id INTEGER,
            image_url TEXT,
            download_url TEXT,
            stock INTEGER DEFAULT -1,
            is_active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `;
    db.exec(createProducts);

    const createOrders = `
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER,
            customer_email TEXT,
            amount INTEGER,
            unique_code INTEGER,
            total_amount INTEGER,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            paid_at DATETIME
        );
    `;
    db.exec(createOrders);
}

function generateId(length = 6) {
    return crypto.randomBytes(length).toString('hex').slice(0, length);
}

function insertLink(originalUrl) {
    const stmt = db.prepare('INSERT INTO links (id, original_url) VALUES (?, ?)');
    let id = generateId();
    try {
        stmt.run(id, originalUrl);
        return id;
    } catch (err) {
        id = generateId();
        stmt.run(id, originalUrl);
        return id;
    }
}

function getLink(id) {
    const stmt = db.prepare('SELECT original_url FROM links WHERE id = ?');
    return stmt.get(id);
}

module.exports = {
    db, // Export the instance
    initDb,
    insertLink,
    getLink
};
