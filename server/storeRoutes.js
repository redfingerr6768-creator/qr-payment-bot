const express = require('express');
const router = express.Router();
const store = require('./store');
const { convertQris } = require('./qris');
const { db } = require('./db');

// ============ PUBLIC API ============

// Categories
router.get('/categories', (req, res) => {
    res.json(store.getAllCategories());
});

// Products
router.get('/products', (req, res) => {
    const categoryId = req.query.category;
    if (categoryId) {
        res.json(store.getProductsByCategory(categoryId));
    } else {
        res.json(store.getAllProducts());
    }
});

router.get('/products/:id', (req, res) => {
    const product = store.getProductById(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
});

// Orders - Create (Checkout)
router.post('/orders', (req, res) => {
    try {
        const { product_id, customer_email } = req.body;

        const product = store.getProductById(product_id);
        if (!product) return res.status(404).json({ error: 'Product not found' });

        // Generate unique code
        let unique_code = 0;
        let total_amount = product.price;
        let attempts = 0;

        while (attempts < 100) {
            unique_code = Math.floor(Math.random() * 99) + 1;
            total_amount = product.price + unique_code;
            if (!store.isOrderAmountPending(total_amount)) break;
            attempts++;
        }

        if (store.isOrderAmountPending(total_amount)) {
            return res.status(503).json({ error: 'Server busy, try again' });
        }

        const orderId = store.createOrder({
            product_id,
            customer_email: customer_email || '',
            amount: product.price,
            unique_code,
            total_amount
        });

        // Generate QRIS
        const configStmt = db.prepare('SELECT qris_payload FROM user_configs LIMIT 1');
        const config = configStmt.get();

        let qrisString = null;
        if (config) {
            qrisString = convertQris(config.qris_payload, total_amount, '12');
        }

        res.json({
            order_id: orderId,
            product: product.name,
            amount: product.price,
            unique_code,
            total_amount,
            qris_string: qrisString
        });
    } catch (err) {
        console.error('Order creation error:', err);
        res.status(500).json({ error: err.message });
    }
});

// Orders - Check Status
router.get('/orders/:id', (req, res) => {
    const order = store.getOrderById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
});

// ============ ADMIN API ============

// Products CRUD
router.get('/admin/products', (req, res) => {
    res.json(store.getAllProducts(false));
});

router.post('/admin/products', (req, res) => {
    try {
        const result = store.createProduct(req.body);
        res.json({ success: true, id: result.lastInsertRowid });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.put('/admin/products/:id', (req, res) => {
    try {
        store.updateProduct(req.params.id, req.body);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/admin/products/:id', (req, res) => {
    try {
        store.deleteProduct(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Categories CRUD
router.post('/admin/categories', (req, res) => {
    try {
        const { name, slug } = req.body;
        store.createCategory(name, slug);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.delete('/admin/categories/:id', (req, res) => {
    try {
        store.deleteCategory(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Orders List
router.get('/admin/orders', (req, res) => {
    res.json(store.getAllOrders());
});

module.exports = router;
