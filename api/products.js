const { getDb, initTables } = require('./_db');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    try {
        await initTables();
        const db = getDb();

        if (req.method === 'GET') {
            const { id } = req.query;
            if (id) {
                const result = await db.execute({
                    sql: 'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?',
                    args: [id]
                });
                if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
                return res.json(result.rows[0]);
            }
            const result = await db.execute(
                'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.is_active = 1 ORDER BY p.created_at DESC'
            );
            return res.json(result.rows);
        }
        res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('Products error:', err);
        res.status(500).json({ error: err.message });
    }
};
