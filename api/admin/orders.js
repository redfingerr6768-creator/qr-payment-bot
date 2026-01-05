const { getDb, initTables } = require('../_db');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        await initTables();
        const db = getDb();

        const result = await db.execute(
            'SELECT o.*, p.name as product_name FROM orders o LEFT JOIN products p ON o.product_id = p.id ORDER BY o.created_at DESC'
        );
        return res.json(result.rows);
    } catch (err) {
        console.error('Admin orders error:', err);
        res.status(500).json({ error: err.message });
    }
};
