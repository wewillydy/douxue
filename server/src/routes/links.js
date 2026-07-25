import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const router = Router();

const DOUYIN_DL_ROOT = path.join(__dirname, '..', '..', 'douyin-downloader');
const LOG_FILE = path.join(__dirname, '..', '..', 'resolver', 'resolve.log');

function logToFile(msg) {
  try {
    fs.appendFileSync(LOG_FILE, msg + '\n', 'utf8');
  } catch (_) {}
}

function resolveShareUrl(shareUrl) {
  return new Promise((resolve, reject) => {
    const script = path.join(__dirname, '..', '..', 'resolver', 'resolve.py');
    exec(`python "${script}" "${shareUrl}"`, {
      timeout: 30000,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      maxBuffer: 1024 * 1024
    }, (err, stdout, stderr) => {
      if (err) {
        if (err.killed) return reject(new Error('解析超时'));
        return reject(new Error(stderr || err.message || '解析失败'));
      }
      try {
        resolve(JSON.parse(stdout));
      } catch (e) {
        reject(new Error('解析结果格式错误: ' + (stdout || '').slice(0, 200)));
      }
    });
  });
}

// ==================== 视频流代理 ====================
router.get('/:id/stream', async (req, res) => {
  const db = req.app.get('db');
  const link = db.prepare('SELECT * FROM links WHERE id = ?').get(req.params.id);
  if (!link) return res.status(404).json({ error: '链接不存在' });

  let videoUrl;
  try {
    const info = await resolveShareUrl(link.share_url);
    videoUrl = info.video_url;
    if (!videoUrl) {
      return res.status(500).json({ error: '无法解析视频地址' });
    }
  } catch (e) {
    console.error('解析视频失败:', e.message);
    return res.status(500).json({ error: '解析视频失败: ' + e.message });
  }

  try {
    const fetchHeaders = {
      'Referer': 'https://www.douyin.com/',
      'Origin': 'https://www.douyin.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36',
    };

    const range = req.headers.range;
    if (range) fetchHeaders['Range'] = range;

    const fetchRes = await fetch(videoUrl, { headers: fetchHeaders, redirect: 'follow' });

    if (!fetchRes.ok && fetchRes.status !== 206) {
      console.error('CDN请求失败:', fetchRes.status, fetchRes.statusText);
      return res.status(502).json({ error: `视频源返回 ${fetchRes.status}` });
    }

    const contentType = fetchRes.headers.get('content-type') || 'video/mp4';
    const contentLength = fetchRes.headers.get('content-length');
    const contentRange = fetchRes.headers.get('content-range');

    if (fetchRes.status === 206 && contentRange) {
      res.status(206);
      res.setHeader('Content-Range', contentRange);
    }

    res.setHeader('Content-Type', contentType);
    if (contentLength) res.setHeader('Content-Length', contentLength);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');

    const reader = fetchRes.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
      res.end();
    } catch (streamErr) {
      console.error('流传输中断:', streamErr.message);
      if (!res.headersSent) res.status(500).end();
      else res.end();
    } finally {
      try { reader.releaseLock(); } catch (_) {}
    }
  } catch (e) {
    console.error('视频流代理失败:', e.message);
    if (!res.headersSent) res.status(500).json({ error: '视频流获取失败' });
  }
});

// ==================== 链接 CRUD ====================

router.get('/', (req, res) => {
  const db = req.app.get('db');
  const { tag_id, tag_ids, page = 1, pageSize = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(pageSize);
  let links, total;

  const ids = tag_ids ? tag_ids.split(',').map(Number).filter(Boolean) : (tag_id ? [parseInt(tag_id)] : []);

  if (ids.length > 0) {
    const placeholders = ids.map(() => '?').join(',');
    links = db.prepare(`SELECT DISTINCT l.* FROM links l JOIN link_tags lt ON l.id = lt.link_id WHERE lt.tag_id IN (${placeholders}) AND l.status = ? ORDER BY l.created_at DESC LIMIT ? OFFSET ?`).all(...ids, 'active', parseInt(pageSize), offset);
    total = db.prepare(`SELECT COUNT(DISTINCT l.id) as total FROM links l JOIN link_tags lt ON l.id = lt.link_id WHERE lt.tag_id IN (${placeholders}) AND l.status = ?`).get(...ids, 'active').total;
  } else {
    links = db.prepare('SELECT * FROM links WHERE status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?').all('active', parseInt(pageSize), offset);
    total = db.prepare('SELECT COUNT(*) as total FROM links WHERE status = ?').get('active').total;
  }

  const result = links.map(l => {
    const tags = db.prepare('SELECT t.* FROM tags t JOIN link_tags lt ON t.id = lt.tag_id WHERE lt.link_id = ?').all(l.id);
    return { ...l, tags };
  });
  res.json({ links: result, total, page: parseInt(page), pageSize: parseInt(pageSize) });
});

router.get('/:id', (req, res) => {
  const db = req.app.get('db');
  const link = db.prepare('SELECT * FROM links WHERE id = ?').get(req.params.id);
  if (!link) return res.status(404).json({ error: '链接不存在' });
  const tags = db.prepare('SELECT t.* FROM tags t JOIN link_tags lt ON t.id = lt.tag_id WHERE lt.link_id = ?').all(link.id);
  res.json({ link: { ...link, tags } });
});

router.post('/', async (req, res) => {
  const db = req.app.get('db');
  const { share_url, title: manualTitle, cover_url: manualCover, author: manualAuthor, tag_ids } = req.body;
  if (!share_url) return res.status(400).json({ error: '请提供抖音分享链接' });

  let title = manualTitle || '', cover_url = manualCover || '', author = manualAuthor || '';

  try {
    const info = await resolveShareUrl(share_url);
    title = title || info.title || '';
    cover_url = cover_url || info.cover_url || '';
    author = author || info.author || '';
  } catch (e) {
    console.error('链接解析失败:', e.message);
  }

  const r = db.prepare('INSERT INTO links (share_url, title, cover_url, author) VALUES (?, ?, ?, ?)').run(share_url, title, cover_url, author);
  const linkId = r.lastInsertRowid;

  if (tag_ids && tag_ids.length > 0) {
    tag_ids.forEach(tid => db.prepare('INSERT OR IGNORE INTO link_tags (link_id, tag_id) VALUES (?, ?)').run(linkId, tid));
  }

  const link = db.prepare('SELECT * FROM links WHERE id = ?').get(linkId);
  const tags = db.prepare('SELECT t.* FROM tags t JOIN link_tags lt ON t.id = lt.tag_id WHERE lt.link_id = ?').all(linkId);
  res.json({ link: { ...link, tags } });
});

router.put('/:id', (req, res) => {
  const db = req.app.get('db');
  const { title, cover_url, author, tag_ids, status } = req.body;
  const link = db.prepare('SELECT * FROM links WHERE id = ?').get(req.params.id);
  if (!link) return res.status(404).json({ error: '链接不存在' });

  if (title !== undefined) db.prepare('UPDATE links SET title = ? WHERE id = ?').run(title, req.params.id);
  if (cover_url !== undefined) db.prepare('UPDATE links SET cover_url = ? WHERE id = ?').run(cover_url, req.params.id);
  if (author !== undefined) db.prepare('UPDATE links SET author = ? WHERE id = ?').run(author, req.params.id);
  if (status !== undefined) db.prepare('UPDATE links SET status = ? WHERE id = ?').run(status, req.params.id);
  if (tag_ids !== undefined) {
    db.prepare('DELETE FROM link_tags WHERE link_id = ?').run(req.params.id);
    tag_ids.forEach(tid => db.prepare('INSERT OR IGNORE INTO link_tags (link_id, tag_id) VALUES (?, ?)').run(req.params.id, tid));
  }

  const updated = db.prepare('SELECT * FROM links WHERE id = ?').get(req.params.id);
  const tags = db.prepare('SELECT t.* FROM tags t JOIN link_tags lt ON t.id = lt.tag_id WHERE lt.link_id = ?').all(req.params.id);
  res.json({ link: { ...updated, tags } });
});

router.delete('/:id', (req, res) => {
  const db = req.app.get('db');
  db.prepare('UPDATE links SET status = ? WHERE id = ?').run('deleted', req.params.id);
  res.json({ message: '已删除' });
});

router.get('/:id/resolve', async (req, res) => {
  const db = req.app.get('db');
  const link = db.prepare('SELECT * FROM links WHERE id = ?').get(req.params.id);
  if (!link) return res.status(404).json({ error: '链接不存在' });

  try {
    const info = await resolveShareUrl(link.share_url);
    res.json({ video_url: info.video_url, title: info.title || link.title, cover_url: info.cover_url || link.cover_url, author: info.author || link.author });
  } catch (e) {
    res.json({ video_url: '', title: link.title, cover_url: link.cover_url, author: link.author, share_url: link.share_url, error: '解析失败' });
  }
});

export default router;
