const db = require('better-sqlite3')('database.sqlite');
const r = db.prepare('SELECT qris_payload FROM user_configs LIMIT 1').get();
console.log(r ? r.qris_payload : 'NOT FOUND');
