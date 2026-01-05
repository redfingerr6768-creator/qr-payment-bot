const { db } = require('./db');

function createTransaction(amount, chatId = null, userName = null) {
    const stmt = db.prepare('INSERT INTO transactions (amount, telegram_chat_id, telegram_user_name) VALUES (?, ?, ?)');
    const info = stmt.run(amount, chatId, userName);
    return info.lastInsertRowid;
}

function isAmountPending(amount) {
    const stmt = db.prepare("SELECT id FROM transactions WHERE amount = ? AND status = 'pending'");
    return !!stmt.get(amount);
}

function updateTransactionStatus(id, status) {
    const stmt = db.prepare('UPDATE transactions SET status = ? WHERE id = ?');
    stmt.run(status, id);
}

function getTransaction(id) {
    const stmt = db.prepare('SELECT * FROM transactions WHERE id = ?');
    return stmt.get(id);
}

function markPaidByAmount(amount) {
    const stmt = db.prepare("UPDATE transactions SET status = 'paid' WHERE amount = ? AND status = 'pending'");
    const info = stmt.run(amount);
    return info.changes > 0;
}

module.exports = {
    createTransaction,
    updateTransactionStatus,
    getTransaction,
    markPaidByAmount,
    isAmountPending
};
