import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

// 个人设置
router.put('/settings', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const { nickname, stage, grade, interest_ids } = req.body;
  if (nickname !== undefined) db.prepare('UPDATE users SET nickname = ? WHERE id = ?').run(nickname, req.user.id);
  if (stage !== undefined) db.prepare('UPDATE users SET stage = ? WHERE id = ?').run(stage, req.user.id);
  if (grade !== undefined) db.prepare('UPDATE users SET grade = ? WHERE id = ?').run(grade, req.user.id);

  if (interest_ids !== undefined) {
    db.prepare('DELETE FROM user_interests WHERE user_id = ?').run(req.user.id);
    interest_ids.forEach(tid => db.prepare('INSERT OR IGNORE INTO user_interests (user_id, tag_id) VALUES (?, ?)').run(req.user.id, tid));
  }

  const user = db.prepare('SELECT id, phone, nickname, stage, grade FROM users WHERE id = ?').get(req.user.id);
  const interests = db.prepare('SELECT t.* FROM tags t JOIN user_interests ui ON t.id = ui.tag_id WHERE ui.user_id = ?').all(req.user.id);
  res.json({ user: { ...user, interests } });
});

// 点赞
router.post('/like/:linkId', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const existing = db.prepare('SELECT 1 FROM user_likes WHERE user_id = ? AND link_id = ?').get(req.user.id, req.params.linkId);
  if (existing) { db.prepare('DELETE FROM user_likes WHERE user_id = ? AND link_id = ?').run(req.user.id, req.params.linkId); res.json({ liked: false }); }
  else { db.prepare('INSERT INTO user_likes (user_id, link_id) VALUES (?, ?)').run(req.user.id, req.params.linkId); res.json({ liked: true }); }
});

// 收藏
router.post('/favorite/:linkId', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const existing = db.prepare('SELECT 1 FROM user_favorites WHERE user_id = ? AND link_id = ?').get(req.user.id, req.params.linkId);
  if (existing) { db.prepare('DELETE FROM user_favorites WHERE user_id = ? AND link_id = ?').run(req.user.id, req.params.linkId); res.json({ favorited: false }); }
  else { db.prepare('INSERT INTO user_favorites (user_id, link_id) VALUES (?, ?)').run(req.user.id, req.params.linkId); res.json({ favorited: true }); }
});

// 已斩
router.post('/conquer/:linkId', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const existing = db.prepare('SELECT 1 FROM user_conquered WHERE user_id = ? AND link_id = ?').get(req.user.id, req.params.linkId);
  if (existing) { db.prepare('DELETE FROM user_conquered WHERE user_id = ? AND link_id = ?').run(req.user.id, req.params.linkId); res.json({ conquered: false }); }
  else { db.prepare('INSERT INTO user_conquered (user_id, link_id) VALUES (?, ?)').run(req.user.id, req.params.linkId); res.json({ conquered: true }); }
});

// 喜欢列表
router.get('/likes', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const { page = 1, pageSize = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  const total = db.prepare('SELECT COUNT(*) as total FROM user_likes WHERE user_id = ?').get(req.user.id).total;
  const items = db.prepare('SELECT l.*, a.created_at as action_time FROM user_likes a JOIN links l ON l.id = a.link_id WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT ? OFFSET ?').all(req.user.id, parseInt(pageSize), offset);
  res.json({ items, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 收藏列表
router.get('/favorites', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const { page = 1, pageSize = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  const total = db.prepare('SELECT COUNT(*) as total FROM user_favorites WHERE user_id = ?').get(req.user.id).total;
  const items = db.prepare('SELECT l.*, a.created_at as action_time FROM user_favorites a JOIN links l ON l.id = a.link_id WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT ? OFFSET ?').all(req.user.id, parseInt(pageSize), offset);
  res.json({ items, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 已斩列表
router.get('/conquered', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const { page = 1, pageSize = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  const total = db.prepare('SELECT COUNT(*) as total FROM user_conquered WHERE user_id = ?').get(req.user.id).total;
  const items = db.prepare('SELECT l.*, a.created_at as action_time FROM user_conquered a JOIN links l ON l.id = a.link_id WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT ? OFFSET ?').all(req.user.id, parseInt(pageSize), offset);
  res.json({ items, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

// 链接状态
router.get('/link-status/:linkId', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const liked = db.prepare('SELECT 1 FROM user_likes WHERE user_id = ? AND link_id = ?').get(req.user.id, req.params.linkId);
  const favorited = db.prepare('SELECT 1 FROM user_favorites WHERE user_id = ? AND link_id = ?').get(req.user.id, req.params.linkId);
  const conquered = db.prepare('SELECT 1 FROM user_conquered WHERE user_id = ? AND link_id = ?').get(req.user.id, req.params.linkId);
  res.json({ liked: !!liked, favorited: !!favorited, conquered: !!conquered });
});

// Feed推荐
router.get('/feed', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  const interests = db.prepare('SELECT tag_id FROM user_interests WHERE user_id = ?').all(req.user.id).map(r => r.tag_id);
  const { page = 1, pageSize = 10 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);

  let links;
  if (interests.length > 0) {
    const placeholders = interests.map(() => '?').join(',');
    links = db.prepare('SELECT DISTINCT l.* FROM links l JOIN link_tags lt ON l.id = lt.link_id WHERE lt.tag_id IN (' + placeholders + ') AND l.status = ? ORDER BY l.created_at DESC LIMIT ? OFFSET ?').all(...interests, 'active', parseInt(pageSize), offset);
  } else if (user.grade) {
    const gradeTag = db.prepare("SELECT id FROM tags WHERE name = ? AND category = 'grade'").get(user.grade);
    if (gradeTag) {
      links = db.prepare('SELECT DISTINCT l.* FROM links l JOIN link_tags lt ON l.id = lt.link_id WHERE lt.tag_id = ? AND l.status = ? ORDER BY l.created_at DESC LIMIT ? OFFSET ?').all(gradeTag.id, 'active', parseInt(pageSize), offset);
    } else {
      links = db.prepare('SELECT * FROM links WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?').all('active', parseInt(pageSize), offset);
    }
  } else {
    links = db.prepare('SELECT * FROM links WHERE status = ? ORDER BY RANDOM() LIMIT ? OFFSET ?').all('active', parseInt(pageSize), offset);
  }

  const result = links.map(l => {
    const tags = db.prepare('SELECT t.* FROM tags t JOIN link_tags lt ON t.id = lt.tag_id WHERE lt.link_id = ?').all(l.id);
    return { ...l, tags };
  });
  res.json({ links: result });
});

export default router;