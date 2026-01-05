const { getDb, initTables } = require('../_db');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    try {
        await initTables();
        const db = getDb();

        if (req.method === 'GET') {
            const result = await db.execute('SELECT * FROM categories ORDER BY name');
            return res.json(result.rows);
        }

        if (req.method === 'POST') {
            const { name, slug } = req.body;
            await db.execute({
                sql: 'INSERT INTO categories (name, slug) VALUES (?, ?)',
                args: [name, slug]
            });
            return res.json({ success: true });
        }

        if (req.method === 'DELETE') {
            const { id } = req.query;
            await db.execute({ sql: 'DELETE FROM categories WHERE id = ?', args: [id] });
            return res.json({ success: true });
        }

        res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('Admin categories error:', err);
        res.status(500).json({ error: err.message });
    }
};
