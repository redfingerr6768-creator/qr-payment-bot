const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const { NewMessage } = require("telegram/events");
const input = require("input");
const fs = require('fs');
const QRCode = require('qrcode');
const { db } = require('./db');
const { createTransaction, markPaidByAmount } = require('./transactions');
const { convertQris } = require('./qris');

// --- CONFIGURATION ---
// User must provide these via ENV or hardcode temporary
const apiId = 37452640;
const apiHash = '9c2a9eae1fbeff004958200c26c1a9ce';
// ---------------------

const sessionFile = 'session.txt';
let stringSession = new StringSession("");

if (fs.existsSync(sessionFile)) {
    stringSession = new StringSession(fs.readFileSync(sessionFile, "utf-8"));
}

let client = null;

// Track claimed codes to prevent duplicates
const claimedCodes = new Set();

async function startUserbot() {
    if (!apiId || !apiHash) {
        console.log("❌ TG_API_ID or TG_API_HASH missing. Userbot not started.");
        return;
    }

    console.log("Loading Userbot...");
    client = new TelegramClient(stringSession, apiId, apiHash, {
        connectionRetries: 5,
    });

    await client.start({
        phoneNumber: async () => await input.text("Please enter your number (e.g. +62...): "),
        password: async () => await input.text("Please enter your password: "),
        phoneCode: async () => await input.text("Please enter the code you received: "),
        onError: (err) => console.log(err),
    });

    console.log("✅ Userbot Connected!");
    fs.writeFileSync(sessionFile, client.session.save());

    // Event Listener for Outgoing Messages (You typing /pay)
    client.addEventHandler(async (event) => {
        const message = event.message;

        // Check if message is text and starts with /pay
        if (message && message.text && message.text.startsWith("/pay ")) {
            const args = message.text.split(" ");
            const amount = parseInt(args[1]);

            if (!isNaN(amount) && amount > 0) {
                console.log(`[Userbot] Detected /pay ${amount} in chat ${message.chatId}`);

                // 1. Get Base QRIS from DB (We assume user has set reasonable default or use a global one)
                // For Userbot, we can perhaps assume the OWNER's config is what we want.
                // Or we can let the user set it via a self-message command like /setqris

                // Let's check if we have a config for this chat, or fallback to a 'global' config?
                // Creating a special 'SELF' config might be better.
                // For now, let's try to find ANY config or a specific one. 
                // We'll trust the 'user_configs' table. Check if there is a config for 'ME' (owner) or generic.

                // Hack: We'll use a specific ID for "Owner Config" or just grab the first one found if user is single-user.
                const stmt = db.prepare('SELECT qris_payload FROM user_configs LIMIT 1');
                const config = stmt.get();

                if (config) {
                    try {
                        console.log("[Userbot] Step 1: Config found. Starting Unique Logic...");
                        // --- UNIQUE AMOUNT LOGIC ---
                        const requireUnique = require('./transactions').isAmountPending;
                        let finalAmount = amount;
                        let uniqueCode = 0;
                        let attempts = 0;

                        // Try to find a unique amount (Base + 1..50)
                        // If base amount is already taken, try adding 1, then 2, etc.
                        // Or straight up random? User asked for random 1-50.
                        // Let's try random first, if collision, try linear.

                        while ((attempts === 0 || requireUnique(finalAmount)) && attempts < 50) {
                            if (attempts === 0) {
                                // First try: random 1-50
                                uniqueCode = Math.floor(Math.random() * 50) + 1;
                            } else {
                                // Next tries: just increment
                                uniqueCode = (uniqueCode % 50) + 1;
                            }
                            finalAmount = amount + uniqueCode;
                            attempts++;
                        }

                        console.log(`[Userbot] Step 2: Unique Amount calculated: ${finalAmount} (Code: ${uniqueCode})`);

                        if (requireUnique(finalAmount)) {
                            console.log("[Userbot] Error: Collision loop failed.");
                            return client.sendMessage(message.chatId, { message: "❌ Server busy (Too many pending transactions with this amount). Try again later." });
                        }
                        // ---------------------------

                        const dynamicQris = convertQris(config.qris_payload, finalAmount, '12');
                        console.log("[Userbot] Step 3: QRIS String generated.");

                        // Register Tx
                        const txId = createTransaction(finalAmount, message.chatId.toString(), "Me");
                        console.log(`[Userbot] Step 4: Transaction DB created with ID ${txId}`);

                        // Generate Image - save to temp file first
                        const path = require('path');
                        const tempPath = path.join(__dirname, `temp_qr_${Date.now()}.png`);
                        await QRCode.toFile(tempPath, dynamicQris);
                        console.log("[Userbot] Step 5: Image saved to:", tempPath);

                        // Send the Photo using file path (workaround for entity issue)
                        const caption = `✅ **Tagihan Dibuat**\n\nNominal: **Rp ${finalAmount.toLocaleString('id-ID')}**\n(Rp ${amount.toLocaleString()} + Kode Unik Rp ${uniqueCode})\n\n_Mohon transfer Sesuai Total (sampai digit terakhir)_`;

                        await client.sendFile(message.chatId, {
                            file: tempPath,
                            caption: caption,
                            forceDocument: false
                        });
                        console.log("[Userbot] Step 6: File Sent Successfully!");

                        // Clean up temp file
                        try { fs.unlinkSync(tempPath); } catch (e) { }

                        // Delete command message
                        try {
                            await client.deleteMessages(message.chatId, [message.id], { revoke: true });
                        } catch (e) { console.log("Failed to delete command (minor):", e.message); }

                    } catch (err) {
                        console.error("[Userbot] CRITICAL ERROR:", err);
                    }
                } else {
                    console.log("[Userbot] No QRIS config found in DB.");
                    // Maybe reply to self? 
                    // await message.reply({message: "❌ System has no QRIS configured. Please set it using the Web UI or Bot first."});
                }
            }
        }

        // Listener for /setqris (Self setup)
        if (message && message.text && message.text.startsWith("/setqris ")) {
            const payload = message.text.replace('/setqris', '').trim();
            // Save to DB as "Global" config
            const stmt = db.prepare('INSERT OR REPLACE INTO user_configs (telegram_chat_id, qris_payload) VALUES (?, ?)');
            stmt.run('global_owner', payload);
            console.log("[Userbot] Saved new global QRIS.");
            await message.delete({ revoke: true });
        }

    }, new NewMessage({ outgoing: true })); // Only listen to messages sent by ME

    // ============================================
    // LISTENER FOR INCOMING PAYMENT NOTIFICATIONS
    // ============================================
    client.addEventHandler(async (event) => {
        const message = event.message;
        if (!message || !message.text) return;

        const text = message.text;

        // Detect payment notification from DANA/OVO/GoPay
        // Common patterns: "Pembayaran sebesar Rp xxx berhasil", "Transfer masuk Rp xxx"
        const paymentPatterns = [
            /(?:pembayaran|transfer|terima|masuk|berhasil).*?[Rr]p\.?\s*([\d.,]+)/i,
            /[Rr]p\.?\s*([\d.,]+).*?(?:pembayaran|transfer|terima|masuk|berhasil)/i,
            /\+\s*[Rr]p\.?\s*([\d.,]+)/i,
            /IDR\s*([\d.,]+)/i
        ];

        for (const pattern of paymentPatterns) {
            const match = text.match(pattern);
            if (match) {
                // Extract amount (remove dots/commas as thousand separators)
                let amountStr = match[1].replace(/\./g, '').replace(/,/g, '');
                const amount = parseInt(amountStr);

                if (amount > 0) {
                    console.log(`[Userbot] Payment detected: Rp ${amount}`);
                    console.log(`[Userbot] Message source: ${message.chatId}`);

                    // Send callback to Vercel production
                    const VERCEL_CALLBACK_URL = 'https://digital-coral-one.vercel.app/api/callback';

                    try {
                        const fetch = require('node-fetch');
                        const res = await fetch(VERCEL_CALLBACK_URL, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                amount: amount,
                                message: text
                            })
                        });
                        const result = await res.json();
                        console.log(`[Userbot] Callback response:`, result);

                        if (result.success) {
                            console.log(`[Userbot] ✅ Order marked as paid for Rp ${amount}`);
                        }
                    } catch (err) {
                        console.error('[Userbot] Callback error:', err);
                    }

                    break; // Only process once per message
                }
            }
        }

        // ============================================
        // AUTO-CLAIM REDEEM CODE FEATURE (FAST MODE)
        // ============================================
        // Detect /claim VET-XXXXX pattern
        const claimPattern = /\/claim\s+(VET-[A-Z0-9]+)/i;
        const claimMatch = text.match(claimPattern);

        if (claimMatch) {
            const claimCode = claimMatch[0]; // Full command: /claim VET-XXXXX
            const codeKey = claimMatch[1];   // Just the code: VET-XXXXX

            // Check if already claimed (prevent duplicates)
            if (claimedCodes.has(codeKey)) {
                console.log(`[Userbot] ⏭️ Already claimed: ${codeKey}`);
                return;
            }

            // Mark as claimed IMMEDIATELY
            claimedCodes.add(codeKey);
            console.log(`[Userbot] 🎁 NEW CODE: ${claimCode}`);

            try {
                // Send INSTANTLY - no delay!
                await client.sendMessage('verify_sheeridbot', { message: claimCode });
                console.log(`[Userbot] ✅ CLAIMED: ${claimCode}`);
            } catch (err) {
                console.error('[Userbot] ❌ Failed:', err.message);
                // Remove from set if failed so we can retry
                claimedCodes.delete(codeKey);
            }
        }
    }, new NewMessage({ incoming: true })); // Listen to INCOMING messages

}


async function sendUserbotNotification(chatId, text) {
    if (client) {
        try {
            await client.sendMessage(chatId, { message: text });
        } catch (err) {
            console.error("Failed to send userbot msg:", err);
        }
    }
}

module.exports = { startUserbot, sendUserbotNotification };

// Auto-start when running this file directly
if (require.main === module) {
    startUserbot().catch(console.error);
}
