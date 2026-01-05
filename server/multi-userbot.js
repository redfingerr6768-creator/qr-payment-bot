const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const { NewMessage } = require("telegram/events");
const input = require("input");
const fs = require('fs');

// --- CONFIGURATION ---
const apiId = 37452640;
const apiHash = '9c2a9eae1fbeff004958200c26c1a9ce';
const POINTS_PER_REDEEM = 5;

// Define your accounts here
const ACCOUNTS = [
    { name: 'Account 1', sessionFile: 'session1.txt' },
    { name: 'Account 2', sessionFile: 'session2.txt' },
];
// ---------------------

// Track claimed codes globally
const claimedCodes = new Set();

// Track the group where redeem codes come from
let redeemGroupId = null;

// Store active clients
const clients = [];

// ============================================
// STATISTICS TRACKING
// ============================================
const stats = {
    startTime: new Date(),
    totalCodes: 0,
    successfulClaims: 0,
    failedClaims: 0,
    totalPoints: 0,
    lastClaimTime: null,
    claimHistory: [],
    messageId: null, // For editing stats message
};

function formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
    if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
}

function generateStatsMessage() {
    const uptime = Date.now() - stats.startTime.getTime();
    const lastClaim = stats.lastClaimTime
        ? new Date(stats.lastClaimTime).toLocaleString('id-ID')
        : 'Belum ada';

    const successRate = stats.totalCodes > 0
        ? Math.round((stats.successfulClaims / (stats.totalCodes * clients.length)) * 100)
        : 0;

    // Beautiful stats display
    const message = `
╔══════════════════════════════════╗
║    📊 AUTO-CLAIM STATISTICS    ║
╚══════════════════════════════════╝

⏱️ **Uptime:** ${formatDuration(uptime)}
👥 **Akun Aktif:** ${clients.length}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🎫 **Total Kode:** ${stats.totalCodes}
✅ **Berhasil Claim:** ${stats.successfulClaims}
❌ **Gagal Claim:** ${stats.failedClaims}
📈 **Success Rate:** ${successRate}%

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💎 **TOTAL POINTS**
╭─────────────────╮
│   ${stats.totalPoints.toLocaleString('id-ID').padStart(8)} pts   │
╰─────────────────╯

⏰ **Last Claim:** ${lastClaim}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🤖 _Bot berjalan otomatis_
`.trim();

    return message;
}

async function updateStatsMessage() {
    if (clients.length === 0) return;

    const detector = clients[0];
    const message = generateStatsMessage();

    try {
        if (stats.messageId) {
            // Edit existing message
            await detector.client.editMessage('me', {
                message: stats.messageId,
                text: message,
                parseMode: 'md'
            });
            console.log('📊 Stats message updated');
        } else {
            // Send new message and save ID
            const sent = await detector.client.sendMessage('me', {
                message: message,
                parseMode: 'md'
            });
            stats.messageId = sent.id;
            console.log('📊 Stats message created');
        }
    } catch (err) {
        console.error('❌ Failed to update stats:', err.message);
        // If edit fails, try sending new message
        if (stats.messageId) {
            stats.messageId = null;
            await updateStatsMessage();
        }
    }
}

// Save stats to file for persistence
function saveStats() {
    const data = {
        totalCodes: stats.totalCodes,
        successfulClaims: stats.successfulClaims,
        failedClaims: stats.failedClaims,
        totalPoints: stats.totalPoints,
        claimHistory: stats.claimHistory.slice(-50) // Keep last 50
    };
    fs.writeFileSync('stats.json', JSON.stringify(data, null, 2));
}

function loadStats() {
    try {
        if (fs.existsSync('stats.json')) {
            const data = JSON.parse(fs.readFileSync('stats.json', 'utf-8'));
            stats.totalCodes = data.totalCodes || 0;
            stats.successfulClaims = data.successfulClaims || 0;
            stats.failedClaims = data.failedClaims || 0;
            stats.totalPoints = data.totalPoints || 0;
            stats.claimHistory = data.claimHistory || [];
            console.log('📂 Loaded previous stats');
        }
    } catch (err) {
        console.log('📊 Starting with fresh stats');
    }
}

async function startAccount(account) {
    console.log(`\n🔄 Starting ${account.name}...`);

    let stringSession = new StringSession("");
    if (fs.existsSync(account.sessionFile)) {
        stringSession = new StringSession(fs.readFileSync(account.sessionFile, "utf-8"));
        console.log(`📂 Loaded session from ${account.sessionFile}`);
    }

    const client = new TelegramClient(stringSession, apiId, apiHash, {
        connectionRetries: 5,
    });

    await client.start({
        phoneNumber: async () => {
            console.log(`\n📱 [${account.name}] Login required!`);
            return await input.text(`Enter phone number for ${account.name} (e.g. +62...): `);
        },
        password: async () => await input.text(`Enter 2FA password for ${account.name}: `),
        phoneCode: async () => await input.text(`Enter the code for ${account.name}: `),
        onError: (err) => console.log(`[${account.name}] Error:`, err.message),
    });

    fs.writeFileSync(account.sessionFile, client.session.save());
    console.log(`✅ ${account.name} connected!`);

    const me = await client.getMe();
    console.log(`👤 Logged in as: ${me.firstName || me.username}`);

    // PRE-RESOLVE bot entity for faster sending
    let botEntity = null;
    try {
        botEntity = await client.getEntity('verify_sheeridbot');
        console.log(`⚡ Bot entity cached for ${account.name}`);
    } catch (e) {
        console.log(`⚠️ Could not cache bot entity for ${account.name}`);
    }

    clients.push({ name: account.name, client, botEntity });
    return client;
}

function setupDetector() {
    if (clients.length === 0) {
        console.log('❌ No accounts loaded!');
        return;
    }

    const detector = clients[0];
    console.log(`\n🔍 Setting up DETECTOR on ${detector.name}`);
    console.log(`📨 Total accounts that will claim: ${clients.length}`);

    detector.client.addEventHandler(async (event) => {
        const message = event.message;
        if (!message || !message.text) return;

        const text = message.text;
        const claimPattern = /\/claim\s+(VET-[A-Z0-9]+)/i;
        const claimMatch = text.match(claimPattern);

        if (claimMatch) {
            const claimCode = claimMatch[0];
            const codeKey = claimMatch[1];

            if (claimedCodes.has(codeKey)) {
                console.log(`⏭️ Already claimed: ${codeKey}`);
                return;
            }

            if (!redeemGroupId && message.chatId) {
                redeemGroupId = message.chatId;
                console.log(`\n[System] 📍 Redeem group saved: ${redeemGroupId}`);
            }

            claimedCodes.add(codeKey);
            stats.totalCodes++;
            stats.lastClaimTime = Date.now();

            const timestamp = new Date().toLocaleTimeString();
            console.log(`\n⚡ [${timestamp}] CODE: ${claimCode}`);
            console.log(`📋 Total clients: ${clients.length}`);

            // Log all clients first
            clients.forEach((c, i) => {
                console.log(`   Client ${i + 1}: ${c.name} - Entity: ${c.botEntity ? 'YES' : 'NO'}`);
            });

            // Send to ALL clients with proper await
            const results = await Promise.all(
                clients.map(async ({ name, client: c, botEntity }) => {
                    const startTime = Date.now();
                    try {
                        console.log(`[${name}] 📤 Sending...`);

                        // Always use username for reliability
                        await c.sendMessage('verify_sheeridbot', { message: claimCode });

                        const elapsed = Date.now() - startTime;
                        console.log(`[${name}] ✅ (${elapsed}ms)`);
                        return { name, success: true, elapsed };
                    } catch (err) {
                        const elapsed = Date.now() - startTime;
                        console.log(`[${name}] ❌ Error: ${err.message} (${elapsed}ms)`);
                        return { name, success: false, error: err.message };
                    }
                })
            );

            // Count results
            const successCount = results.filter(r => r.success).length;
            const failCount = results.filter(r => !r.success).length;

            console.log(`\n📊 Result: ${successCount}/${clients.length} claimed`);
            console.log(`💎 Points: +${successCount * POINTS_PER_REDEEM}pts\n`);

            // Update stats
            stats.successfulClaims += successCount;
            stats.failedClaims += failCount;
            stats.totalPoints += successCount * POINTS_PER_REDEEM;
            stats.claimHistory.push({
                code: codeKey,
                time: Date.now(),
                success: successCount,
                failed: failCount
            });

            saveStats();
            updateStatsMessage();
        }
    }, new NewMessage({ incoming: true }));

    console.log(`✅ Detector ready! Listening for redeem codes...\n`);
}

async function main() {
    console.log('╔════════════════════════════════════════╗');
    console.log('║     MULTI-ACCOUNT AUTO-CLAIM BOT       ║');
    console.log('╚════════════════════════════════════════╝');
    console.log(`\n📊 Loading ${ACCOUNTS.length} accounts...\n`);

    loadStats();

    for (const account of ACCOUNTS) {
        try {
            await startAccount(account);
        } catch (err) {
            console.error(`❌ Failed to start ${account.name}:`, err.message);
        }
    }

    setupDetector();

    console.log('════════════════════════════════════════');
    console.log(`✅ ${clients.length}/${ACCOUNTS.length} accounts running!`);
    console.log('🔍 Monitoring for redeem codes...');
    console.log('⏰ Auto /up every 12h 1m enabled');
    console.log('════════════════════════════════════════\n');

    // Send initial stats message
    setTimeout(() => updateStatsMessage(), 3000);

    // AUTO /up EVERY 12 HOURS 1 MINUTE
    const UP_INTERVAL = (12 * 60 + 1) * 60 * 1000;

    async function sendUpToAll() {
        if (!redeemGroupId) {
            console.log(`\n⏰ Waiting for redeem group to be detected first...`);
            return;
        }
        console.log(`\n⏰ [${new Date().toLocaleTimeString()}] Sending /up to group...`);
        for (const { name, client } of clients) {
            try {
                await client.sendMessage(redeemGroupId, { message: '/up' });
                console.log(`[${name}] ✅ Sent /up to group`);
            } catch (err) {
                console.error(`[${name}] ❌ Failed to send /up:`, err.message);
            }
            await new Promise(r => setTimeout(r, 1000));
        }
        console.log('⏰ Next /up in 12h 1m\n');
    }

    setTimeout(() => sendUpToAll(), 5000);
    setInterval(() => sendUpToAll(), UP_INTERVAL);

    // Update stats every 5 minutes
    setInterval(() => updateStatsMessage(), 5 * 60 * 1000);

    process.on('SIGINT', () => {
        console.log('\n👋 Shutting down...');
        saveStats();
        clients.forEach(c => c.client.disconnect());
        process.exit(0);
    });
}

main().catch(console.error);
