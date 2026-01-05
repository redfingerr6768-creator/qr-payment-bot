const { getDb, initTables } = require('../_db');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    try {
        await initTables();
        const db = getDb();

        if (req.method === 'GET') {
            const result = await db.execute(
                'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.created_at DESC'
            );
            return res.json(result.rows);
        }

        if (req.method === 'POST') {
            const { name, description, price, category_id, image_url, download_url, stock } = req.body;
            const result = await db.execute({
                sql: 'INSERT INTO products (name, description, price, category_id, image_url, download_url, stock) VALUES (?, ?, ?, ?, ?, ?, ?)',
                args: [name, description || '', price, category_id || null, image_url || '', download_url || '', stock ?? -1]
            });
            return res.json({ success: true, id: result.lastInsertRowid });
        }

        if (req.method === 'PUT') {
            const { id, name, description, price, category_id, image_url, download_url, stock, is_active } = req.body;
            await db.execute({
                sql: 'UPDATE products SET name=?, description=?, price=?, category_id=?, image_url=?, download_url=?, stock=?, is_active=? WHERE id=?',
                args: [name, description, price, category_id, image_url, download_url, stock, is_active, id]
            });
            return res.json({ success: true });
        }

        if (req.method === 'DELETE') {
            const { id } = req.query;
            await db.execute({ sql: 'DELETE FROM products WHERE id = ?', args: [id] });
            return res.json({ success: true });
        }

        res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('Admin products error:', err);
        res.status(500).json({ error: err.message });
    }
};
