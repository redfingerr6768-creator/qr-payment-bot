const db = require('better-sqlite3')('database.sqlite');
const info = db.pragma('table_info(transactions)');
console.log(info);
