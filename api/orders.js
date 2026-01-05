const { getDb, initTables } = require('./_db');
const { convertQris } = require('./_qris');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    try {
        await initTables();
        const db = getDb();

        if (req.method === 'GET') {
            const { id } = req.query;
            if (!id) return res.status(400).json({ error: 'Order ID required' });

            const result = await db.execute({
                sql: `SELECT o.*, p.name as product_name, p.download_url 
                      FROM orders o 
                      LEFT JOIN products p ON o.product_id = p.id 
                      WHERE o.id = ?`,
                args: [id]
            });
            if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
            return res.json(result.rows[0]);
        }

        if (req.method === 'POST') {
            const { product_id, customer_email } = req.body;

            const prodResult = await db.execute({
                sql: 'SELECT * FROM products WHERE id = ?',
                args: [product_id]
            });
            if (prodResult.rows.length === 0) return res.status(404).json({ error: 'Product not found' });
            const product = prodResult.rows[0];

            let unique_code = 0;
            let total_amount = product.price;
            let attempts = 0;

            while (attempts < 100) {
                unique_code = Math.floor(Math.random() * 99) + 1;
                total_amount = product.price + unique_code;

                const check = await db.execute({
                    sql: "SELECT id FROM orders WHERE total_amount = ? AND status = 'pending'",
                    args: [total_amount]
                });
                if (check.rows.length === 0) break;
                attempts++;
            }

            const insertResult = await db.execute({
                sql: 'INSERT INTO orders (product_id, customer_email, amount, unique_code, total_amount) VALUES (?, ?, ?, ?, ?)',
                args: [product_id, customer_email || '', product.price, unique_code, total_amount]
            });

            const qrisPayload = process.env.QRIS_PAYLOAD || '';
            let qrisString = null;
            if (qrisPayload) {
                qrisString = convertQris(qrisPayload, total_amount, '12');
            }

            // Convert BigInt to Number for JSON serialization
            const orderId = Number(insertResult.lastInsertRowid);

            return res.json({
                order_id: orderId,
                product: product.name,
                amount: product.price,
                unique_code,
                total_amount,
                qris_string: qrisString
            });
        }

        res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('Orders error:', err);
        res.status(500).json({ error: err.message });
    }
};
