const { Telegraf } = require('telegraf');
const QRCode = require('qrcode');
const { db } = require('./db');
const { createTransaction } = require('./transactions');
const { convertQris } = require('./qris');

let bot = null;

function initBot(token) {
    if (!token) {
        console.log("No Bot Token provided. Bot skipped.");
        return;
    }

    bot = new Telegraf(token);

    bot.command('start', (ctx) => {
        ctx.reply("Welcome to QRISMax Bot! 🤖\n\nPlease set your Base QRIS first.\nCopy the 'Raw String' from the website and type:\n\n/setqris <paste_string_here>");
    });

    bot.command('setqris', (ctx) => {
        const message = ctx.message.text;
        const payload = message.replace('/setqris', '').trim();

        if (payload.length < 20) {
            return ctx.reply("Invalid QRIS String. Please copy it correctly from the website.");
        }

        const stmt = db.prepare('INSERT OR REPLACE INTO user_configs (telegram_chat_id, qris_payload) VALUES (?, ?)');
        stmt.run(ctx.chat.id.toString(), payload);

        ctx.reply("✅ Base QRIS Saved! Now you can type:\n/pay 10000");
    });

    bot.command('pay', async (ctx) => {
        const parts = ctx.message.text.split(' ');
        if (parts.length < 2) return ctx.reply("Usage: /pay <amount>");

        const amount = parseInt(parts[1]);
        if (isNaN(amount)) return ctx.reply("Invalid amount.");

        // Get Base QRIS
        const stmt = db.prepare('SELECT qris_payload FROM user_configs WHERE telegram_chat_id = ?');
        const userConfig = stmt.get(ctx.chat.id.toString());

        if (!userConfig) {
            return ctx.reply("❌ No Base QRIS found. Please use /setqris <string> first.");
        }

        try {
            // 1. Generate Dynamic QRIS String
            const dynamicQris = convertQris(userConfig.qris_payload, amount, '12');

            // 2. Register Transaction in DB
            const txId = createTransaction(amount, ctx.chat.id.toString(), ctx.from.first_name);

            // 3. Generate Image
            const buffer = await QRCode.toBuffer(dynamicQris);

            // 4. Send Photo
            await ctx.replyWithPhoto({ source: buffer }, { caption: `✅ Generated QRIS: Rp ${amount.toLocaleString('id-ID')}\nTxID: ${txId}` });

        } catch (err) {
            console.error(err);
            ctx.reply("Error generating QRIS: " + err.message);
        }
    });

    bot.launch().then(() => console.log("Telegram Bot Started!"));

    // Enable graceful stop
    process.once('SIGINT', () => bot.stop('SIGINT'));
    process.once('SIGTERM', () => bot.stop('SIGTERM'));
}

async function sendTelegramNotification(chatId, message) {
    if (bot && chatId) {
        try {
            await bot.telegram.sendMessage(chatId, message);
        } catch (err) {
            console.error("Failed to send Telegram message", err);
        }
    }
}

module.exports = { initBot, sendTelegramNotification };
