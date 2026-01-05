const express = require('express');
const cors = require('cors');
const QRCode = require('qrcode');
const { initDb, insertLink, getLink } = require('./db');
const { createTransaction, getTransaction, markPaidByAmount, updateTransactionStatus } = require('./transactions');
const path = require('path');

const app = express();
const PORT = 7000;
const HOST = 'http://localhost:7000'; // Change this if deploying

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
    res.send('QRISMax Server is Running!');
});

// Initialize DB
initDb();

// Store Routes (E-Commerce)
const storeRoutes = require('./storeRoutes');
app.use('/api', storeRoutes);

// 1. Create Dynamic Link Endpoint
// In a real app, you might want to upload the image first, decode it here (using jimp/jsqr), 
// but we will do decoding on the client for better UX and just send the URL here.
app.post('/api/convert', async (req, res) => {
    try {
        const { originalUrl } = req.body;

        if (!originalUrl) {
            return res.status(400).json({ error: 'Original URL is required' });
        }

        const id = await insertLink(originalUrl);
        const shortUrl = `${HOST}/${id}`;

        // Generate new QR Code for the short URL
        const qrCodeDataUrl = await QRCode.toDataURL(shortUrl);

        res.json({
            id,
            originalUrl,
            shortUrl,
            qrCodeDataUrl
        });

    } catch (error) {
        console.error('Error converting link:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 3. Transaction System (DIY Gateway)

// A. Create a "Session" when user generates QR
app.post('/api/create-transaction', (req, res) => {
    try {
        const { amount } = req.body;
        if (!amount) return res.status(400).json({ error: "Amount required" });

        const id = createTransaction(parseInt(amount));
        res.json({ id });
    } catch (error) {
        console.error("Create Tx Error:", error);
        res.status(500).json({ error: error.message });
    }
});

// B. Poll Status
app.get('/api/transaction/:id', (req, res) => {
    const tx = getTransaction(req.params.id);
    res.json(tx);
});

// Userbot Init
const { startUserbot, sendUserbotNotification } = require('./userbot');
startUserbot(); // This will trigger interactive login in console if session missing

// C. Webhook (The "Notification Reader" hits this)
// Expected input: { message: "Credit Rp 150.000 from ..." }
app.post('/api/callback', (req, res) => {
    try {
        const { message, amount } = req.body;
        console.log("Webhook received:", req.body);

        let paidAmount = 0;

        // Logic: Try to parse amount from message string if 'amount' param not sent explicitly
        if (amount) {
            paidAmount = parseInt(amount);
        } else if (message) {
            // Simple regex to find numbers
            const numbers = message.replace(/[^0-9]/g, '');
            if (numbers) paidAmount = parseInt(numbers);
        }

        console.log("Parsed Amount:", paidAmount);

        if (paidAmount > 0) {
            // Mark latest pending transaction with this amount as paid (Telegram Bot system)
            const success = markPaidByAmount(paidAmount);
            if (success) {
                console.log(`Payment confirmed for Rp ${paidAmount} (Transaction)`);

                // --- TELEGRAM USERBOT NOTIFICATION ---
                const stmt = require('./db').db.prepare("SELECT telegram_chat_id FROM transactions WHERE amount = ? AND status = 'paid' ORDER BY id DESC LIMIT 1");
                const tx = stmt.get(paidAmount);
                if (tx && tx.telegram_chat_id) {
                    sendUserbotNotification(tx.telegram_chat_id, `✅ **PAYMENT RECEIVED!**\n\nRp ${paidAmount.toLocaleString('id-ID')}\nSource: ${message || 'Unknown'}`);
                }
            }

            // Also check E-Commerce Orders
            const store = require('./store');
            const orderSuccess = store.markOrderPaidByAmount(paidAmount);
            if (orderSuccess) {
                console.log(`Payment confirmed for Rp ${paidAmount} (Order)`);
            }

            if (success || orderSuccess) {
                return res.json({ success: true, message: 'Payment Confirmed' });
            }
        }

        res.json({ success: false, message: 'No matching pending transaction found' });
    } catch (error) {
        console.error("Webhook Error:", error);
        res.status(500).json({ error: error.message });
    }
});

// 2. Redirect Endpoint
app.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const link = await getLink(id);

        if (link) {
            // Basic analytics could go here (update scan count)
            res.redirect(link.original_url);
        } else {
            res.status(404).send('Link not found or expired.');
        }
    } catch (error) {
        console.error('Error redirecting:', error);
        res.status(500).send('Internal server error');
    }
});

// 404 Handler (Log what path was requested)
app.use((req, res, next) => {
    console.log(`[404] Requested path not found: ${req.method} ${req.url}`);
    res.status(404).send('Not Found');
});

app.listen(PORT, () => {
    console.log(`Server running on ${HOST}`);
});
