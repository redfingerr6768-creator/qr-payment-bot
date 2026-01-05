const { getDb, initTables } = require('./_db');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    try {
        await initTables();
        const db = getDb();

        if (req.method === 'GET') {
            const result = await db.execute('SELECT * FROM categories ORDER BY name');
            return res.json(result.rows);
        }
        res.status(405).json({ error: 'Method not allowed' });
    } catch (err) {
        console.error('Categories error:', err);
        res.status(500).json({ error: err.message });
    }
};
