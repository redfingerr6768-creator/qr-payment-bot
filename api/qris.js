const { convertQris } = require('./_qris');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { amount } = req.query;

        if (!amount) {
            return res.status(400).json({ error: 'Amount required' });
        }

        const qrisPayload = process.env.QRIS_PAYLOAD;

        if (!qrisPayload) {
            return res.status(500).json({ error: 'QRIS not configured' });
        }

        const qrisString = convertQris(qrisPayload, parseInt(amount), '12');

        return res.json({
            amount: parseInt(amount),
            qris_string: qrisString
        });
    } catch (err) {
        console.error('QRIS generation error:', err);
        res.status(500).json({ error: err.message });
    }
};
