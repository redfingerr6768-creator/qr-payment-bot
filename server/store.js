const { db } = require('./db');

// ============ CATEGORIES ============
function getAllCategories() {
    return db.prepare('SELECT * FROM categories ORDER BY name').all();
}

function getCategoryBySlug(slug) {
    return db.prepare('SELECT * FROM categories WHERE slug = ?').get(slug);
}

function createCategory(name, slug) {
    const stmt = db.prepare('INSERT INTO categories (name, slug) VALUES (?, ?)');
    return stmt.run(name, slug);
}

function deleteCategory(id) {
    return db.prepare('DELETE FROM categories WHERE id = ?').run(id);
}

// ============ PRODUCTS ============
function getAllProducts(activeOnly = true) {
    if (activeOnly) {
        return db.prepare('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.is_active = 1 ORDER BY p.created_at DESC').all();
    }
    return db.prepare('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.created_at DESC').all();
}

function getProductById(id) {
    return db.prepare('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?').get(id);
}

function getProductsByCategory(categoryId) {
    return db.prepare('SELECT * FROM products WHERE category_id = ? AND is_active = 1').all(categoryId);
}

function createProduct({ name, description, price, category_id, image_url, download_url, stock }) {
    const stmt = db.prepare(`
        INSERT INTO products (name, description, price, category_id, image_url, download_url, stock)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    return stmt.run(name, description || '', price, category_id || null, image_url || '', download_url || '', stock ?? -1);
}

function updateProduct(id, { name, description, price, category_id, image_url, download_url, stock, is_active }) {
    const stmt = db.prepare(`
        UPDATE products SET 
            name = ?, description = ?, price = ?, category_id = ?, 
            image_url = ?, download_url = ?, stock = ?, is_active = ?
        WHERE id = ?
    `);
    return stmt.run(name, description, price, category_id, image_url, download_url, stock, is_active, id);
}

function deleteProduct(id) {
    return db.prepare('DELETE FROM products WHERE id = ?').run(id);
}

// ============ ORDERS ============
function createOrder({ product_id, customer_email, amount, unique_code, total_amount }) {
    const stmt = db.prepare(`
        INSERT INTO orders (product_id, customer_email, amount, unique_code, total_amount)
        VALUES (?, ?, ?, ?, ?)
    `);
    const info = stmt.run(product_id, customer_email || '', amount, unique_code, total_amount);
    return info.lastInsertRowid;
}

function getOrderById(id) {
    return db.prepare(`
        SELECT o.*, p.name as product_name, p.download_url 
        FROM orders o 
        LEFT JOIN products p ON o.product_id = p.id 
        WHERE o.id = ?
    `).get(id);
}

function getAllOrders() {
    return db.prepare(`
        SELECT o.*, p.name as product_name 
        FROM orders o 
        LEFT JOIN products p ON o.product_id = p.id 
        ORDER BY o.created_at DESC
    `).all();
}

function markOrderPaidByAmount(totalAmount) {
    const stmt = db.prepare(`
        UPDATE orders SET status = 'paid', paid_at = CURRENT_TIMESTAMP 
        WHERE total_amount = ? AND status = 'pending'
    `);
    const info = stmt.run(totalAmount);
    return info.changes > 0;
}

function getPendingOrderByAmount(totalAmount) {
    return db.prepare("SELECT * FROM orders WHERE total_amount = ? AND status = 'pending'").get(totalAmount);
}

function isOrderAmountPending(totalAmount) {
    const row = db.prepare("SELECT id FROM orders WHERE total_amount = ? AND status = 'pending'").get(totalAmount);
    return !!row;
}

module.exports = {
    // Categories
    getAllCategories,
    getCategoryBySlug,
    createCategory,
    deleteCategory,
    // Products
    getAllProducts,
    getProductById,
    getProductsByCategory,
    createProduct,
    updateProduct,
    deleteProduct,
    // Orders
    createOrder,
    getOrderById,
    getAllOrders,
    markOrderPaidByAmount,
    getPendingOrderByAmount,
    isOrderAmountPending
};
