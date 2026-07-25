import initSqlJs from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '..', 'douxue.db');

let db = null;

// 封装 sql.js 为类似 better-sqlite3 的同步API
function wrap(db) {
  return {
    prepare(sql) {
      let stmt;
      try { stmt = db.prepare(sql); } catch (e) { stmt = null; }
      return {
        get(...params) {
          if (!stmt) return undefined;
          try {
            stmt.bind(params);
            if (stmt.step()) return stmt.getAsObject();
            return undefined;
          } finally { stmt.reset(); }
        },
        all(...params) {
          if (!stmt) return [];
          try {
            stmt.bind(params);
            const rows = [];
            while (stmt.step()) rows.push(stmt.getAsObject());
            return rows;
          } finally { stmt.reset(); }
        },
        run(...params) {
          if (!stmt) return { changes: 0, lastInsertRowid: 0 };
          try {
            stmt.bind(params);
            stmt.step();
            const rowsModified = db.getRowsModified();
            return { changes: rowsModified, lastInsertRowid: rowsModified > 0 ? this._lastInsertId() : 0 };
          } finally { stmt.reset(); }
        },
        _lastInsertId() {
          const r = db.exec('SELECT last_insert_rowid() as id');
          return r.length > 0 ? r[0].values[0][0] : 0;
        }
      };
    },
    exec(sql) {
      db.run(sql);
      saveDb();
    },
    transaction(fn) {
      return (...args) => {
        db.run('BEGIN');
        try { fn(...args); db.run('COMMIT'); saveDb(); }
        catch (e) { db.run('ROLLBACK'); throw e; }
      };
    }
  };
}

function saveDb() {
  if (!db) return;
  try {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (e) {
    console.error('数据库保存失败:', e.message);
  }
}

export async function initDb() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  return wrap(db);
}

export { saveDb };