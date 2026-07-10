import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categories, db, mapNote, mapProduct } from './db.js';

const app = express();
const port = Number(process.env.PORT || 4000);
const isProduction = process.env.NODE_ENV === 'production';
const allowedOrigins = String(process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');

app.disable('x-powered-by');
app.use((_, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  });
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || !isProduction || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('当前来源不被允许'));
  }
}));
app.use(express.json({ limit: '2mb' }));

const noteSelect = `
  SELECT notes.*, users.name, users.handle, users.avatar, users.bio
  FROM notes
  JOIN users ON users.id = notes.user_id
`;

function getNote(id) {
  const note = db.prepare(`${noteSelect} WHERE notes.id = ?`).get(id);
  return note ? mapNote(note) : null;
}

function moderationStatus(text) {
  const blocked = ['低俗', '刷单', '硬广', '虚假宣传', '恶意引流'];
  return blocked.some((word) => text.includes(word)) ? '待复审' : '已通过';
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: '大绿本', slogan: '记录美好生活，解锁生活灵感' });
});

app.post('/api/auth/login', (req, res) => {
  const phone = String(req.body.phone || '').trim();
  const code = String(req.body.code || '').trim();
  if (!/^1\d{10}$/.test(phone)) {
    res.status(400).json({ message: '请输入 11 位手机号' });
    return;
  }
  if (code && code !== '123456') {
    res.status(400).json({ message: '验证码错误' });
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE id = 1').get();
  res.json({ token: 'demo-token', user, isNewUser: false });
});

app.post('/api/auth/register', (req, res) => {
  const phone = String(req.body.phone || '').trim();
  const code = String(req.body.code || '').trim();
  const nickname = String(req.body.nickname || '').trim();
  if (!/^1\d{10}$/.test(phone)) {
    res.status(400).json({ message: '请输入 11 位手机号' });
    return;
  }
  if (code !== '123456') {
    res.status(400).json({ message: '验证码错误' });
    return;
  }
  if (nickname.length < 2 || nickname.length > 20) {
    res.status(400).json({ message: '昵称需为 2-20 个字符' });
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE id = 1').get();
  res.status(201).json({ token: 'demo-token', user: { ...user, name: nickname }, isNewUser: true });
});

app.get('/api/categories', (_req, res) => {
  res.json(categories);
});

app.get('/api/topics', (_req, res) => {
  const topics = db
    .prepare(`
      SELECT official_topic AS name, COUNT(*) AS notes, SUM(likes + saves + shares) AS heat
      FROM notes
      WHERE official_topic != ''
      GROUP BY official_topic
      ORDER BY heat DESC
    `)
    .all();
  res.json(topics);
});

app.get('/api/notes', (req, res) => {
  const category = String(req.query.category || '推荐');
  const search = String(req.query.search || '').trim();
  const params = {};
  const where = [];

  if (category && category !== '推荐') {
    where.push('notes.category = @category');
    params.category = category;
  }

  if (search) {
    where.push(`(
      notes.title LIKE @search OR
      notes.content LIKE @search OR
      notes.location LIKE @search OR
      users.name LIKE @search OR
      notes.official_topic LIKE @search OR
      EXISTS (SELECT 1 FROM tags WHERE tags.note_id = notes.id AND tags.name LIKE @search) OR
      EXISTS (SELECT 1 FROM products WHERE products.id = notes.product_id AND products.name LIKE @search)
    )`);
    params.search = `%${search}%`;
  }

  const order = category === '推荐'
    ? 'ORDER BY notes.featured DESC, notes.quality_score DESC, (notes.likes + notes.saves + notes.comments_count * 3 + notes.shares * 2) DESC'
    : 'ORDER BY datetime(notes.created_at) DESC';
  const sql = `${noteSelect} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ${order}`;
  res.json(db.prepare(sql).all(params).map(mapNote));
});

app.get('/api/rankings', (_req, res) => {
  const hotNotes = db
    .prepare(`${noteSelect} ORDER BY (notes.likes + notes.saves + notes.comments_count * 3 + notes.shares * 2) DESC LIMIT 5`)
    .all()
    .map(mapNote);
  const creators = db
    .prepare('SELECT id, name, handle, avatar, bio, followers FROM users ORDER BY followers DESC LIMIT 5')
    .all();
  res.json({ hotNotes, creators });
});

app.get('/api/following', (_req, res) => {
  const notes = db
    .prepare(`
      ${noteSelect}
      WHERE notes.user_id IN (SELECT following_id FROM follows WHERE follower_id = 1)
      ORDER BY datetime(notes.created_at) DESC
    `)
    .all()
    .map(mapNote);
  res.json(notes);
});

app.get('/api/notes/:id', (req, res) => {
  const note = getNote(req.params.id);
  if (!note) {
    res.status(404).json({ message: '笔记不存在' });
    return;
  }

  db.prepare(`
    INSERT INTO browse_history (user_id, note_id, viewed_at)
    VALUES (1, ?, ?)
    ON CONFLICT(user_id, note_id) DO UPDATE SET viewed_at = excluded.viewed_at
  `).run(req.params.id, new Date().toISOString());

  const comments = db
    .prepare(`
      SELECT comments.id, comments.body, comments.created_at AS createdAt, users.name, users.avatar
      FROM comments
      JOIN users ON users.id = comments.user_id
      WHERE comments.note_id = ?
      ORDER BY datetime(comments.created_at) DESC
    `)
    .all(req.params.id);
  const related = db
    .prepare(`${noteSelect} WHERE notes.id != ? AND notes.category = ? ORDER BY notes.quality_score DESC LIMIT 4`)
    .all(req.params.id, note.category)
    .map(mapNote);

  res.json({
    ...note,
    comments: comments.map((comment) => ({
      id: comment.id,
      body: comment.body,
      createdAt: comment.createdAt,
      author: {
        name: comment.name,
        avatar: comment.avatar
      }
    })),
    related
  });
});

app.post('/api/notes', (req, res) => {
  const { title, content, category, location, tags, cover, contentType, productId } = req.body;
  if (!title?.trim() || !content?.trim()) {
    res.status(400).json({ message: '标题和正文不能为空' });
    return;
  }
  if (title.trim().length > 48 || content.trim().length > 5000) {
    res.status(400).json({ message: '标题或正文超出长度限制' });
    return;
  }
  if (category && !categories.includes(category)) {
    res.status(400).json({ message: '无效的内容频道' });
    return;
  }

  const auditStatus = moderationStatus(`${title} ${content}`);
  const result = db
    .prepare(`
      INSERT INTO notes (user_id, title, content, cover, category, location, content_type, product_id, audit_status, quality_score, created_at)
      VALUES (@userId, @title, @content, @cover, @category, @location, @contentType, @productId, @auditStatus, 78, @createdAt)
    `)
    .run({
      userId: 1,
      title: title.trim(),
      content: content.trim(),
      cover: cover || 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=85',
      category: category || '美食',
      location: location || '',
      contentType: contentType || '图文',
      productId: productId || null,
      auditStatus,
      createdAt: new Date().toISOString()
    });

  const tagList = Array.isArray(tags)
    ? tags
    : String(tags || '')
        .split(/[,\s#，]+/)
        .filter(Boolean);
  const insertTag = db.prepare('INSERT INTO tags (note_id, name) VALUES (?, ?)');
  tagList.slice(0, 8).forEach((tag) => insertTag.run(result.lastInsertRowid, tag));

  db.prepare(`
    INSERT INTO messages (type, title, body, unread, created_at)
    VALUES ('系统通知', '发布审核${auditStatus}', '你的笔记「${title.trim()}」已提交，当前状态：${auditStatus}。', 1, ?)
  `).run(new Date().toISOString());

  res.status(201).json(getNote(result.lastInsertRowid));
});

app.patch('/api/notes/:id/reaction', (req, res) => {
  const id = Number(req.params.id);
  const type = ['save', 'share'].includes(req.body.type) ? req.body.type : 'like';
  const fieldMap = { save: 'saved', like: 'liked', share: null };
  const countMap = { save: 'saves', like: 'likes', share: 'shares' };
  const countField = countMap[type];
  const field = fieldMap[type];
  const note = db.prepare(`SELECT ${field ? `${field},` : ''} ${countField} FROM notes WHERE id = ?`).get(id);

  if (!note) {
    res.status(404).json({ message: '笔记不存在' });
    return;
  }

  if (type === 'share') {
    db.prepare('UPDATE notes SET shares = shares + 1 WHERE id = ?').run(id);
  } else {
    const nextActive = note[field] ? 0 : 1;
    const nextCount = Math.max(0, note[countField] + (nextActive ? 1 : -1));
    db.prepare(`UPDATE notes SET ${field} = ?, ${countField} = ? WHERE id = ?`).run(nextActive, nextCount, id);
  }

  res.json(getNote(id));
});

app.patch('/api/users/:id/follow', (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === 1) {
    res.status(400).json({ message: '不能关注自己' });
    return;
  }
  const exists = db.prepare('SELECT 1 FROM follows WHERE follower_id = 1 AND following_id = ?').get(targetId);
  if (exists) {
    db.prepare('DELETE FROM follows WHERE follower_id = 1 AND following_id = ?').run(targetId);
    db.prepare('UPDATE users SET followers = MAX(0, followers - 1) WHERE id = ?').run(targetId);
  } else {
    db.prepare('INSERT INTO follows (follower_id, following_id) VALUES (1, ?)').run(targetId);
    db.prepare('UPDATE users SET followers = followers + 1 WHERE id = ?').run(targetId);
  }
  res.json({ followed: !exists });
});

app.post('/api/notes/:id/comments', (req, res) => {
  const noteId = Number(req.params.id);
  const body = String(req.body.body || '').trim();
  if (!db.prepare('SELECT id FROM notes WHERE id = ?').get(noteId)) {
    res.status(404).json({ message: '笔记不存在' });
    return;
  }
  if (!body) {
    res.status(400).json({ message: '评论不能为空' });
    return;
  }
  if (body.length > 500) {
    res.status(400).json({ message: '评论不能超过 500 字' });
    return;
  }
  if (moderationStatus(body) !== '已通过') {
    res.status(400).json({ message: '评论包含疑似违规内容，已拦截' });
    return;
  }

  const createdAt = new Date().toISOString();
  const result = db.prepare('INSERT INTO comments (note_id, user_id, body, created_at) VALUES (?, 1, ?, ?)').run(noteId, body, createdAt);
  db.prepare('UPDATE notes SET comments_count = comments_count + 1 WHERE id = ?').run(noteId);
  const user = db.prepare('SELECT name, avatar FROM users WHERE id = 1').get();
  res.status(201).json({ id: result.lastInsertRowid, body, createdAt, author: user });
});

app.get('/api/products', (req, res) => {
  const category = String(req.query.category || '');
  const rows = category
    ? db.prepare('SELECT * FROM products WHERE category = ? ORDER BY sales DESC').all(category)
    : db.prepare('SELECT * FROM products ORDER BY sales DESC').all();
  res.json(rows.map(mapProduct));
});

app.post('/api/products/:id/cart', (req, res) => {
  const product = mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id));
  if (!product) {
    res.status(404).json({ message: '商品不存在' });
    return;
  }
  db.prepare(`
    INSERT INTO messages (type, title, body, unread, created_at)
    VALUES ('商业通知', '商品已加入购物车', ?, 1, ?)
  `).run(`「${product.name}」已加入购物车，可在商城继续结算。`, new Date().toISOString());
  res.json({ ok: true, product });
});

app.get('/api/messages', (_req, res) => {
  res.json(db.prepare('SELECT * FROM messages ORDER BY pinned DESC, datetime(created_at) DESC').all());
});

app.patch('/api/messages/read', (_req, res) => {
  db.prepare('UPDATE messages SET unread = 0').run();
  res.json({ ok: true });
});

app.delete('/api/messages', (_req, res) => {
  db.prepare('DELETE FROM messages WHERE pinned = 0').run();
  res.json({ ok: true });
});

app.get('/api/drafts', (_req, res) => {
  res.json(db.prepare('SELECT * FROM drafts WHERE user_id = 1 ORDER BY datetime(updated_at) DESC').all());
});

app.post('/api/drafts', (req, res) => {
  const { title = '', content = '', category = '生活', location = '', tags = '', cover = '', contentType = '图文', productId = null } = req.body;
  const result = db
    .prepare(`
      INSERT INTO drafts (user_id, title, content, category, location, tags, cover, content_type, product_id, updated_at)
      VALUES (1, @title, @content, @category, @location, @tags, @cover, @contentType, @productId, @updatedAt)
    `)
    .run({ title, content, category, location, tags, cover, contentType, productId, updatedAt: new Date().toISOString() });
  res.status(201).json({ id: result.lastInsertRowid });
});

app.delete('/api/drafts/:id', (req, res) => {
  db.prepare('DELETE FROM drafts WHERE id = ? AND user_id = 1').run(req.params.id);
  res.json({ ok: true });
});

app.get('/api/me', (_req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = 1').get();
  const stats = db
    .prepare(`
      SELECT
        COUNT(*) AS notes,
        COALESCE(SUM(likes), 0) AS likes,
        COALESCE(SUM(saves), 0) AS saves,
        COALESCE(SUM(shares), 0) AS shares
      FROM notes
      WHERE user_id = 1
    `)
    .get();
  const notes = db.prepare(`${noteSelect} WHERE notes.user_id = 1 ORDER BY datetime(notes.created_at) DESC`).all().map(mapNote);
  const drafts = db.prepare('SELECT * FROM drafts WHERE user_id = 1 ORDER BY datetime(updated_at) DESC').all();
  const history = db
    .prepare(`
      ${noteSelect}
      JOIN browse_history ON browse_history.note_id = notes.id
      WHERE browse_history.user_id = 1
      ORDER BY datetime(browse_history.viewed_at) DESC
      LIMIT 12
    `)
    .all()
    .map(mapNote);

  res.json({
    id: user.id,
    name: user.name,
    handle: user.handle,
    avatar: user.avatar,
    bio: user.bio,
    gender: user.gender,
    interests: user.interests.split(',').filter(Boolean),
    followers: user.followers,
    following: user.following,
    stats,
    notes,
    drafts,
    history,
    creatorCenter: {
      views: 128600,
      growth: '+18%',
      income: 326.8,
      tasks: ['真实好物测评', '城市灵感官', '新手创作训练营']
    }
  });
});

if (isProduction) {
  app.use(express.static(distDir, { maxAge: '1y', immutable: true, index: false }));
  app.get('*splat', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use((req, res) => {
  res.status(404).json({ message: '接口不存在' });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.message === '当前来源不被允许' ? 403 : 500).json({
    message: error.message === '当前来源不被允许' ? error.message : '服务暂时不可用，请稍后重试'
  });
});

const server = app.listen(port, () => {
  console.log(`API server running at http://localhost:${port}`);
});

function shutdown(signal) {
  console.log(`${signal} received, closing server`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
