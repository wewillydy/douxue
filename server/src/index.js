import express from 'express';
import cors from 'cors';
import { initDb, saveDb } from './db.js';
import authRoutes from './routes/auth.js';
import tagsRoutes from './routes/tags.js';
import linksRoutes from './routes/links.js';
import userRoutes from './routes/user.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const db = await initDb();
app.set('db', db);

// ===== 建表 =====
db.exec('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT UNIQUE NOT NULL, nickname TEXT DEFAULT \'\', stage TEXT DEFAULT \'\', grade TEXT DEFAULT \'\', created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
db.exec('CREATE TABLE IF NOT EXISTS sms_codes (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, code TEXT NOT NULL, expires_at DATETIME NOT NULL)');
db.exec('CREATE TABLE IF NOT EXISTS links (id INTEGER PRIMARY KEY AUTOINCREMENT, share_url TEXT NOT NULL, title TEXT DEFAULT \'\', cover_url TEXT DEFAULT \'\', author TEXT DEFAULT \'\', status TEXT DEFAULT \'active\', created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
db.exec('CREATE TABLE IF NOT EXISTS tags (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL, parent_id INTEGER DEFAULT 0)');
db.exec('CREATE TABLE IF NOT EXISTS link_tags (link_id INTEGER NOT NULL, tag_id INTEGER NOT NULL, PRIMARY KEY (link_id, tag_id))');
db.exec('CREATE TABLE IF NOT EXISTS user_likes (user_id INTEGER NOT NULL, link_id INTEGER NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, link_id))');
db.exec('CREATE TABLE IF NOT EXISTS user_favorites (user_id INTEGER NOT NULL, link_id INTEGER NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, link_id))');
db.exec('CREATE TABLE IF NOT EXISTS user_conquered (user_id INTEGER NOT NULL, link_id INTEGER NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, link_id))');
db.exec('CREATE TABLE IF NOT EXISTS user_interests (user_id INTEGER NOT NULL, tag_id INTEGER NOT NULL, PRIMARY KEY (user_id, tag_id))');

setInterval(() => saveDb(), 30000);

app.use('/api/auth', authRoutes);
app.use('/api/tags', tagsRoutes);
app.use('/api/links', linksRoutes);
app.use('/api/user', userRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log('douxue server started: http://localhost:' + PORT);
  initTags(db);
});

function initTags(db) {
  const count = db.prepare('SELECT COUNT(*) as c FROM tags').get();
  if (count && count.c > 0) return;

  const stages = [
    { name: '\u5c0f\u5b66', grades: ['\u4e00\u5e74\u7ea7','\u4e8c\u5e74\u7ea7','\u4e09\u5e74\u7ea7','\u56db\u5e74\u7ea7','\u4e94\u5e74\u7ea7','\u516d\u5e74\u7ea7'] },
    { name: '\u521d\u4e2d', grades: ['\u4e03\u5e74\u7ea7','\u516b\u5e74\u7ea7','\u4e5d\u5e74\u7ea7'] },
    { name: '\u9ad8\u4e2d', grades: ['\u9ad8\u4e00','\u9ad8\u4e8c','\u9ad8\u4e09'] }
  ];
  const stageIds = {};
  stages.forEach(s => {
    const r = db.prepare('INSERT INTO tags (name, category, parent_id) VALUES (?,?,?)').run(s.name, 'stage', 0);
    stageIds[s.name] = r.lastInsertRowid;
    s.grades.forEach(g => db.prepare('INSERT INTO tags (name, category, parent_id) VALUES (?,?,?)').run(g, 'grade', stageIds[s.name]));
  });

  const subjects = [
    { name: '\u8bed\u6587', dims: ['\u57fa\u7840\u77e5\u8bc6','\u9605\u8bfb\u7406\u89e3','\u5199\u4f5c','\u6587\u8a00\u6587','\u8bd7\u8bcd\u9274\u8d4f'] },
    { name: '\u6570\u5b66', dims: ['\u4ee3\u6570','\u51e0\u4f55','\u6982\u7387\u4e0e\u7edf\u8ba1','\u51fd\u6570'] },
    { name: '\u82f1\u8bed', dims: ['\u8bcd\u6c47','\u8bed\u6cd5','\u9605\u8bfb','\u542c\u529b','\u5199\u4f5c','\u53e3\u8bed'] },
    { name: '\u7269\u7406', dims: ['\u529b\u5b66','\u7535\u5b66','\u70ed\u5b66','\u5149\u5b66','\u58f0\u5b66','\u539f\u5b50\u7269\u7406'] },
    { name: '\u5316\u5b66', dims: ['\u65e0\u673a\u5316\u5b66','\u6709\u673a\u5316\u5b66','\u7269\u7406\u5316\u5b66','\u5206\u6790\u5316\u5b66'] },
    { name: '\u751f\u7269', dims: ['\u7ec6\u80de\u751f\u7269\u5b66','\u9057\u4f20\u5b66','\u751f\u6001\u5b66','\u4eba\u4f53\u751f\u7406'] },
    { name: '\u5386\u53f2', dims: ['\u4e2d\u56fd\u53e4\u4ee3\u53f2','\u4e2d\u56fd\u8fd1\u73b0\u4ee3\u53f2','\u4e16\u754c\u53e4\u4ee3\u53f2','\u4e16\u754c\u8fd1\u73b0\u4ee3\u53f2'] },
    { name: '\u5730\u7406', dims: ['\u81ea\u7136\u5730\u7406','\u4eba\u6587\u5730\u7406','\u533a\u57df\u5730\u7406','\u5730\u56fe\u6280\u80fd'] },
    { name: '\u653f\u6cbb', dims: ['\u7ecf\u6d4e\u751f\u6d3b','\u653f\u6cbb\u751f\u6d3b','\u6587\u5316\u751f\u6d3b','\u54f2\u5b66'] },
    { name: '\u5176\u4ed6', dims: ['\u7efc\u5408'] }
  ];

  const points = {};
  points['\u8bed\u6587'] = {}; points['\u8bed\u6587']['\u57fa\u7840\u77e5\u8bc6'] = ['\u5b57\u97f3\u5b57\u5f62','\u8bcd\u8bed\u8fa8\u6790','\u75c5\u53e5\u4fee\u6539','\u6807\u70b9\u7b26\u53f7','\u4fee\u8f9e\u624b\u6cd5']; points['\u8bed\u6587']['\u9605\u8bfb\u7406\u89e3'] = ['\u8bb0\u53d9\u6587\u9605\u8bfb','\u8bf4\u660e\u6587\u9605\u8bfb','\u8bae\u8bba\u6587\u9605\u8bfb','\u5c0f\u8bf4\u9605\u8bfb','\u6563\u6587\u9605\u8bfb']; points['\u8bed\u6587']['\u5199\u4f5c'] = ['\u8bb0\u53d9\u6587\u5199\u4f5c','\u8bae\u8bba\u6587\u5199\u4f5c','\u6750\u6599\u4f5c\u6587','\u547d\u9898\u4f5c\u6587']; points['\u8bed\u6587']['\u6587\u8a00\u6587'] = ['\u5b9e\u8bcd\u865a\u8bcd','\u6587\u8a00\u53e5\u5f0f','\u6587\u8a00\u7ffb\u8bd1','\u6587\u8a00\u6587\u9605\u8bfb']; points['\u8bed\u6587']['\u8bd7\u8bcd\u9274\u8d4f'] = ['\u5510\u8bd7\u9274\u8d4f','\u5b8b\u8bcd\u9274\u8d4f','\u5143\u66f2\u9274\u8d4f','\u73b0\u4ee3\u8bd7\u9274\u8d4f'];
  points['\u6570\u5b66'] = {}; points['\u6570\u5b66']['\u4ee3\u6570'] = ['\u5b9e\u6570','\u4ee3\u6570\u5f0f','\u65b9\u7a0b','\u4e0d\u7b49\u5f0f','\u56e0\u5f0f\u5206\u89e3','\u4e8c\u6b21\u6839\u5f0f']; points['\u6570\u5b66']['\u51e0\u4f55'] = ['\u4e09\u89d2\u5f62','\u56db\u8fb9\u5f62','\u5706','\u76f8\u4f3c\u4e09\u89d2\u5f62','\u52fe\u80a1\u5b9a\u7406','\u4e09\u89d2\u51fd\u6570']; points['\u6570\u5b66']['\u6982\u7387\u4e0e\u7edf\u8ba1'] = ['\u6982\u7387','\u7edf\u8ba1','\u6570\u636e\u5206\u6790']; points['\u6570\u5b66']['\u51fd\u6570'] = ['\u4e00\u6b21\u51fd\u6570','\u4e8c\u6b21\u51fd\u6570','\u53cd\u6bd4\u4f8b\u51fd\u6570','\u6307\u6570\u51fd\u6570','\u5bf9\u6570\u51fd\u6570'];
  points['\u82f1\u8bed'] = {}; points['\u82f1\u8bed']['\u8bcd\u6c47'] = ['\u5355\u8bcd\u8bb0\u5fc6','\u77ed\u8bed\u642d\u914d','\u8bcd\u4e49\u8fa8\u6790']; points['\u82f1\u8bed']['\u8bed\u6cd5'] = ['\u65f6\u6001','\u8bed\u6001','\u4ece\u53e5','\u975e\u8c13\u8bed\u52a8\u8bcd','\u865a\u62df\u8bed\u6c14']; points['\u82f1\u8bed']['\u9605\u8bfb'] = ['\u9605\u8bfb\u7406\u89e3','\u5b8c\u5f62\u586b\u7a7a','\u4e03\u9009\u4e94']; points['\u82f1\u8bed']['\u542c\u529b'] = ['\u77ed\u5bf9\u8bdd','\u957f\u5bf9\u8bdd','\u72ec\u767d']; points['\u82f1\u8bed']['\u5199\u4f5c'] = ['\u5e94\u7528\u6587\u5199\u4f5c','\u8bfb\u540e\u7eed\u5199','\u6982\u8981\u5199\u4f5c']; points['\u82f1\u8bed']['\u53e3\u8bed'] = ['\u60c5\u666f\u5bf9\u8bdd','\u8bdd\u9898\u8868\u8fbe'];
  points['\u7269\u7406'] = {}; points['\u7269\u7406']['\u529b\u5b66'] = ['\u8fd0\u52a8\u5b66','\u725b\u987f\u5b9a\u5f8b','\u529f\u548c\u80fd','\u52a8\u91cf','\u673a\u68b0\u632f\u52a8']; points['\u7269\u7406']['\u7535\u5b66'] = ['\u7535\u8def\u57fa\u7840','\u7535\u78c1\u611f\u5e94','\u4ea4\u53d8\u7535\u6d41','\u7535\u78c1\u573a']; points['\u7269\u7406']['\u70ed\u5b66'] = ['\u70ed\u529b\u5b66\u5b9a\u5f8b','\u5206\u5b50\u52a8\u7406\u8bba']; points['\u7269\u7406']['\u5149\u5b66'] = ['\u51e0\u4f55\u5149\u5b66','\u7269\u7406\u5149\u5b66']; points['\u7269\u7406']['\u58f0\u5b66'] = ['\u58f0\u6ce2','\u8d85\u58f0\u6ce2']; points['\u7269\u7406']['\u539f\u5b50\u7269\u7406'] = ['\u539f\u5b50\u7ed3\u6784','\u6838\u7269\u7406'];
  points['\u5316\u5b66'] = {}; points['\u5316\u5b66']['\u65e0\u673a\u5316\u5b66'] = ['\u5143\u7d20\u5316\u5408\u7269','\u6c27\u5316\u8fd8\u539f','\u79bb\u5b50\u53cd\u5e94','\u7535\u5316\u5b66']; points['\u5316\u5b66']['\u6709\u673a\u5316\u5b66'] = ['\u70c3','\u70c3\u7684\u884d\u751f\u7269','\u6709\u673a\u5408\u6210','\u9ad8\u5206\u5b50']; points['\u5316\u5b66']['\u7269\u7406\u5316\u5b66'] = ['\u5316\u5b66\u53cd\u5e94\u901f\u7387','\u5316\u5b66\u5e73\u8861','\u70ed\u5316\u5b66']; points['\u5316\u5b66']['\u5206\u6790\u5316\u5b66'] = ['\u7269\u8d28\u7684\u91cf','\u6ef4\u5b9a\u5206\u6790'];
  points['\u751f\u7269'] = {}; points['\u751f\u7269']['\u7ec6\u80de\u751f\u7269\u5b66'] = ['\u7ec6\u80de\u7ed3\u6784','\u7ec6\u80de\u4ee3\u8c22','\u7ec6\u80de\u5206\u88c2']; points['\u751f\u7269']['\u9057\u4f20\u5b66'] = ['\u9057\u4f20\u89c4\u5f8b','\u57fa\u56e0\u8868\u8fbe','\u53d8\u5f02\u4e0e\u80b2\u79cd']; points['\u751f\u7269']['\u751f\u6001\u5b66'] = ['\u79cd\u7fa4\u4e0e\u7fa4\u843d','\u751f\u6001\u7cfb\u7edf','\u73af\u5883\u4fdd\u62a4']; points['\u751f\u7269']['\u4eba\u4f53\u751f\u7406'] = ['\u795e\u7ecf\u8c03\u8282','\u4f53\u6db2\u8c03\u8282','\u514d\u75ab\u8c03\u8282'];
  points['\u5386\u53f2'] = {}; points['\u5386\u53f2']['\u4e2d\u56fd\u53e4\u4ee3\u53f2'] = ['\u5148\u79e6','\u79e6\u6c49','\u968b\u5510','\u5b8b\u5143','\u660e\u6e05']; points['\u5386\u53f2']['\u4e2d\u56fd\u8fd1\u73b0\u4ee3\u53f2'] = ['\u4e2b\u7247\u6218\u4e89','\u6297\u65e5\u6218\u4e89','\u89e3\u653e\u6218\u4e89','\u6539\u9769\u5f00\u653e']; points['\u5386\u53f2']['\u4e16\u754c\u53e4\u4ee3\u53f2'] = ['\u53e4\u5e0c\u814a\u7f57\u9a6c','\u4e2d\u4e16\u7eaa']; points['\u5386\u53f2']['\u4e16\u754c\u8fd1\u73b0\u4ee3\u53f2'] = ['\u6587\u827a\u590d\u5174','\u5de5\u4e1a\u9769\u547d','\u4e16\u754c\u5927\u6218','\u51b7\u6218'];
  points['\u5730\u7406'] = {}; points['\u5730\u7406']['\u81ea\u7136\u5730\u7406'] = ['\u6c14\u5019','\u5730\u5f62','\u6c34\u6587','\u571f\u58e4']; points['\u5730\u7406']['\u4eba\u6587\u5730\u7406'] = ['\u4eba\u53e3','\u57ce\u5e02','\u519c\u4e1a','\u5de5\u4e1a','\u4ea4\u901a']; points['\u5730\u7406']['\u533a\u57df\u5730\u7406'] = ['\u4e2d\u56fd\u5730\u7406','\u4e16\u754c\u5730\u7406']; points['\u5730\u7406']['\u5730\u56fe\u6280\u80fd'] = ['\u7b49\u9ad8\u7ebf','\u7ecf\u7eac\u7f51','GIS'];
  points['\u653f\u6cbb'] = {}; points['\u653f\u6cbb']['\u7ecf\u6d4e\u751f\u6d3b'] = ['\u5546\u54c1\u4e0e\u8d27\u5e01','\u5e02\u573a\u7ecf\u6d4e','\u5b8f\u89c2\u8c03\u63a7']; points['\u653f\u6cbb']['\u653f\u6cbb\u751f\u6d3b'] = ['\u516c\u6c11\u6743\u5229','\u653f\u5e9c\u804c\u80fd','\u56fd\u9645\u5173\u7cfb']; points['\u653f\u6cbb']['\u6587\u5316\u751f\u6d3b'] = ['\u6587\u5316\u4f20\u627f','\u6587\u5316\u521b\u65b0','\u6587\u5316\u81ea\u4fe1']; points['\u653f\u6cbb']['\u54f2\u5b66'] = ['\u552f\u7269\u8bba','\u8fa9\u8bc1\u6cd5','\u8ba4\u8bc6\u8bba','\u5386\u53f2\u552f\u7269\u4e3b\u4e49'];
  points['\u5176\u4ed6'] = {}; points['\u5176\u4ed6']['\u7efc\u5408'] = ['\u901a\u8bc6','\u79d1\u666e','\u5b66\u4e60\u65b9\u6cd5'];

  subjects.forEach(subj => {
    const r = db.prepare('INSERT INTO tags (name, category, parent_id) VALUES (?,?,?)').run(subj.name, 'subject', 0);
    const subjId = r.lastInsertRowid;
    subj.dims.forEach(dim => {
      const r2 = db.prepare('INSERT INTO tags (name, category, parent_id) VALUES (?,?,?)').run(dim, 'dimension', subjId);
      const pts = (points[subj.name] || {})[dim] || [];
      pts.forEach(p => db.prepare('INSERT INTO tags (name, category, parent_id) VALUES (?,?,?)').run(p, 'point', r2.lastInsertRowid));
    });
  });

  console.log('tags initialized');
}