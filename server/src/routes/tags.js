import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  const db = req.app.get('db');
  const all = db.prepare('SELECT * FROM tags ORDER BY category, id').all();
  res.json({ tags: all });
});

router.get('/:category', (req, res) => {
  const db = req.app.get('db');
  const tags = db.prepare('SELECT * FROM tags WHERE category = ? ORDER BY id').all(req.params.category);
  res.json({ tags });
});

router.get('/children/:parentId', (req, res) => {
  const db = req.app.get('db');
  const tags = db.prepare('SELECT * FROM tags WHERE parent_id = ? ORDER BY id').all(req.params.parentId);
  res.json({ tags });
});

export default router;