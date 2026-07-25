import { Router } from 'express';
import { generateToken, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.post('/send-code', (req, res) => {
  const db = req.app.get('db');
  const { phone } = req.body;
  if (!phone || !/^1\d{10}$/.test(phone)) return res.status(400).json({ error: '请输入正确的手机号' });
  const code = '1234';
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  db.prepare('DELETE FROM sms_codes WHERE phone = ?').run(phone);
  db.prepare('INSERT INTO sms_codes (phone, code, expires_at) VALUES (?, ?, ?)').run(phone, code, expiresAt);
  res.json({ message: '验证码已发送', code });
});

router.post('/login', (req, res) => {
  const db = req.app.get('db');
  const { phone, code } = req.body;
  if (!phone || !code) return res.status(400).json({ error: '手机号和验证码不能为空' });
  const record = db.prepare('SELECT * FROM sms_codes WHERE phone = ? ORDER BY id DESC LIMIT 1').get(phone);
  if (!record || record.code !== code || new Date(record.expires_at) < new Date()) {
    return res.status(400).json({ error: '验证码错误或已过期' });
  }
  db.prepare('DELETE FROM sms_codes WHERE phone = ?').run(phone);
  let user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user) {
    const r = db.prepare('INSERT INTO users (phone, nickname) VALUES (?, ?)').run(phone, '同学' + phone.slice(-4));
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(r.lastInsertRowid);
  }
  const token = generateToken(user);
  res.json({ token, user: { id: user.id, phone: user.phone, nickname: user.nickname, stage: user.stage, grade: user.grade } });
});

router.get('/me', authMiddleware, (req, res) => {
  const db = req.app.get('db');
  const user = db.prepare('SELECT id, phone, nickname, stage, grade, created_at FROM users WHERE id = ?').get(req.user.id);
  res.json({ user });
});

export default router;