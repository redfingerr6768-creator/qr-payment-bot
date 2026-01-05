const { getDb, initTables } = require('./_db');

module.exports = async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.status(200).end();

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        await initTables();
        const db = getDb();

        const { message, amount } = req.body;
        console.log('Callback received:', req.body);

        let paidAmount = 0;
        if (amount) {
            paidAmount = parseInt(amount);
        } else if (message) {
            const numbers = message.replace(/[^0-9]/g, '');
            if (numbers) paidAmount = parseInt(numbers);
        }

        console.log('Parsed amount:', paidAmount);

        if (paidAmount > 0) {
            const result = await db.execute({
                sql: "UPDATE orders SET status = 'paid', paid_at = CURRENT_TIMESTAMP WHERE total_amount = ? AND status = 'pending'",
                args: [paidAmount]
            });

            if (result.rowsAffected > 0) {
                console.log(`Payment confirmed for Rp ${paidAmount}`);
                return res.json({ success: true, message: 'Payment confirmed' });
            }
        }

        res.json({ success: false, message: 'No matching pending order' });
    } catch (err) {
        console.error('Callback error:', err);
        res.status(500).json({ error: err.message });
    }
};
