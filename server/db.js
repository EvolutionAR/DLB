import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, 'data');

fs.mkdirSync(dataDir, { recursive: true });

export const db = new Database(path.join(dataDir, 'dlb.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

function hasColumn(table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((item) => item.name === column);
}

function addColumn(table, column, definition) {
  if (!hasColumn(table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    handle TEXT NOT NULL UNIQUE,
    avatar TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    followers INTEGER NOT NULL DEFAULT 0,
    following INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    cover TEXT NOT NULL,
    category TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    likes INTEGER NOT NULL DEFAULT 0,
    saves INTEGER NOT NULL DEFAULT 0,
    comments_count INTEGER NOT NULL DEFAULT 0,
    liked INTEGER NOT NULL DEFAULT 0,
    saved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    FOREIGN KEY (note_id) REFERENCES notes(id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (note_id) REFERENCES notes(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS follows (
    follower_id INTEGER NOT NULL,
    following_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (follower_id, following_id)
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    image TEXT NOT NULL,
    price REAL NOT NULL,
    original_price REAL NOT NULL,
    rating REAL NOT NULL DEFAULT 4.8,
    sales INTEGER NOT NULL DEFAULT 0,
    coupon TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    unread INTEGER NOT NULL DEFAULT 1,
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '生活',
    location TEXT NOT NULL DEFAULT '',
    tags TEXT NOT NULL DEFAULT '',
    cover TEXT NOT NULL DEFAULT '',
    content_type TEXT NOT NULL DEFAULT '图文',
    product_id INTEGER,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS browse_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    note_id INTEGER NOT NULL,
    viewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, note_id)
  );
`);

addColumn('users', 'gender', "TEXT NOT NULL DEFAULT ''");
addColumn('users', 'interests', "TEXT NOT NULL DEFAULT '美妆,穿搭,美食'");
addColumn('notes', 'content_type', "TEXT NOT NULL DEFAULT '图文'");
addColumn('notes', 'video_duration', 'INTEGER NOT NULL DEFAULT 0');
addColumn('notes', 'shares', 'INTEGER NOT NULL DEFAULT 0');
addColumn('notes', 'featured', 'INTEGER NOT NULL DEFAULT 0');
addColumn('notes', 'official_topic', 'TEXT NOT NULL DEFAULT ""');
addColumn('notes', 'product_id', 'INTEGER');
addColumn('notes', 'quality_score', 'INTEGER NOT NULL DEFAULT 70');
addColumn('notes', 'audit_status', "TEXT NOT NULL DEFAULT '已通过'");

const insertUser = db.prepare(`
  INSERT OR IGNORE INTO users (id, name, handle, avatar, bio, followers, following, gender, interests)
  VALUES (@id, @name, @handle, @avatar, @bio, @followers, @following, @gender, @interests)
`);

[
  {
    id: 1,
    name: '大绿本用户',
    handle: 'dalvben',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
    bio: '记录美好生活，解锁生活灵感',
    followers: 48200,
    following: 138,
    gender: '女',
    interests: '美妆,穿搭,美食,旅行'
  },
  {
    id: 2,
    name: '阿森',
    handle: 'asenstudio',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    bio: '把普通日子拍得漂亮一点',
    followers: 19300,
    following: 96,
    gender: '男',
    interests: '摄影,旅行,学习'
  },
  {
    id: 3,
    name: '棠梨',
    handle: 'tangli_home',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    bio: '家居改造和轻食记录',
    followers: 73500,
    following: 241,
    gender: '女',
    interests: '家居,美食,母婴'
  },
  {
    id: 4,
    name: '小鹿穿搭记',
    handle: 'deerstyle',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
    bio: '通勤穿搭和胶囊衣橱实践者',
    followers: 36800,
    following: 122,
    gender: '女',
    interests: '穿搭,美妆'
  }
].forEach((user) => insertUser.run(user));

db.prepare(`
  UPDATE users
  SET name = '大绿本用户',
      handle = 'dalvben',
      bio = '记录美好生活，解锁生活灵感',
      gender = '女',
      interests = '美妆,穿搭,美食,旅行'
  WHERE id = 1
`).run();

const insertProduct = db.prepare(`
  INSERT OR IGNORE INTO products (id, name, category, image, price, original_price, rating, sales, coupon, description)
  VALUES (@id, @name, @category, @image, @price, @original_price, @rating, @sales, @coupon, @description)
`);

[
  {
    id: 1,
    name: '便携冷萃咖啡杯',
    category: '家居日用',
    image: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=600&q=85',
    price: 69,
    original_price: 99,
    rating: 4.9,
    sales: 3210,
    coupon: '新人立减 10 元',
    description: '适合通勤和露营的轻量冷萃杯，密封防漏，支持随身挂载。'
  },
  {
    id: 2,
    name: '低饱和玫瑰唇釉',
    category: '美妆护肤',
    image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=85',
    price: 89,
    original_price: 129,
    rating: 4.8,
    sales: 8420,
    coupon: '达人专属价',
    description: '显气色不挑皮，薄涂日常，厚涂适合约会和拍照。'
  },
  {
    id: 3,
    name: '小户型模块收纳柜',
    category: '家居日用',
    image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=600&q=85',
    price: 299,
    original_price: 399,
    rating: 4.7,
    sales: 1680,
    coupon: '满 299 减 40',
    description: '客厅、卧室、玄关都能用的组合收纳，低矮视觉更清爽。'
  },
  {
    id: 4,
    name: '通勤百搭针织开衫',
    category: '穿搭配饰',
    image: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=600&q=85',
    price: 159,
    original_price: 229,
    rating: 4.8,
    sales: 5020,
    coupon: '限时秒杀',
    description: '柔软不扎，空调房和早晚温差都适合，三色可选。'
  }
].forEach((product) => insertProduct.run(product));

const insertFollow = db.prepare('INSERT OR IGNORE INTO follows (follower_id, following_id) VALUES (?, ?)');
insertFollow.run(1, 2);
insertFollow.run(1, 3);

const currentNoteCount = db.prepare('SELECT COUNT(*) AS count FROM notes').get().count;
if (currentNoteCount < 10) {
  const insertNote = db.prepare(`
    INSERT INTO notes
      (user_id, title, content, cover, category, location, likes, saves, comments_count, liked, saved, content_type, video_duration, shares, featured, official_topic, product_id, quality_score, created_at)
    VALUES
      (@user_id, @title, @content, @cover, @category, @location, @likes, @saves, @comments_count, @liked, @saved, @content_type, @video_duration, @shares, @featured, @official_topic, @product_id, @quality_score, @created_at)
  `);
  const insertTag = db.prepare('INSERT INTO tags (note_id, name) VALUES (?, ?)');
  const insertComment = db.prepare('INSERT INTO comments (note_id, user_id, body, created_at) VALUES (?, ?, ?, ?)');
  const notes = [
    ['周末去湖边晒太阳，顺手整理了野餐清单', '轻食、保温杯、湿巾、小毯子和一本薄薄的书。下午四点的光刚刚好，拍照不用滤镜也很温柔。', 'https://images.unsplash.com/photo-1499696010180-025ef6e1a8f9?auto=format&fit=crop&w=900&q=85', '旅行', '杭州 西湖', 1289, 402, 22, 1, 0, '图文', 0, 118, 1, '周末去哪儿', 1, 88, 1, ['野餐', '周末', '生活方式']],
    ['手机也能拍出杂志感咖啡店照片', '靠窗坐，曝光压低一点，人物不要站太满。后期只拉一点对比和暖色，氛围就出来了。', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85', '学习', '上海 衡山路', 2891, 1110, 89, 0, 1, '短视频', 42, 320, 1, '手机摄影挑战', 1, 92, 2, ['拍照教程', '咖啡店', '手机摄影']],
    ['18 平小客厅改造：收纳和氛围都要', '把电视柜换成低矮组合柜，茶几改边几，地毯用浅色但别太白。空间一下子松弛了很多。', 'https://images.unsplash.com/photo-1484101403633-562f891dc89a?auto=format&fit=crop&w=900&q=85', '家居', '成都 武侯', 5312, 2304, 176, 1, 1, '图文', 0, 610, 1, '小户型改造', 3, 96, 3, ['小户型', '客厅改造', '收纳']],
    ['夏天通勤妆：十分钟出门也有气色', '底妆只上局部，腮红用膏状，唇釉选择低饱和玫瑰色。重点是干净和轻薄。', 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=900&q=85', '美妆', '南京 新街口', 3620, 980, 61, 0, 0, '图文', 0, 244, 0, '通勤变美计划', 2, 86, 1, ['通勤妆', '夏日妆容', '新手友好']],
    ['广州两天一夜路线，适合第一次来的人', '第一天老城区吃早茶和糖水，第二天去沙面慢慢逛。不要把行程塞太满，城市的味道在路上。', 'https://images.unsplash.com/photo-1547981609-4b6bfe67ca0b?auto=format&fit=crop&w=900&q=85', '旅行', '广州 越秀', 4178, 1886, 104, 0, 1, '图文', 0, 380, 1, '城市漫游地图', null, 93, 2, ['广州旅行', '城市漫游', '周末去哪']],
    ['不用开火的夏日轻食碗', '牛油果、玉米粒、虾仁、糙米饭和一点油醋汁。冰箱里有什么就放什么，重点是口感层次。', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=85', '美食', '厦门 思明', 2410, 1332, 47, 1, 0, '短视频', 55, 180, 0, '清爽一夏', null, 82, 3, ['轻食', '夏日食谱', '健康餐']],
    ['七天胶囊衣橱：上班不再乱穿', '用三件上衣、两条裤子、一件针织开衫搭出一周通勤。颜色控制在黑白灰绿，早上省下很多时间。', 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85', '穿搭', '北京 朝阳', 3290, 1421, 58, 0, 0, '图文', 0, 220, 1, '一周穿搭模板', 4, 90, 4, ['通勤穿搭', '胶囊衣橱', '基础款']],
    ['宝宝辅食收纳怎么做才不乱', '一周做两次分装，冷冻盒贴日期。蔬菜泥和肉泥分开冻，搭配起来更灵活。', 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=900&q=85', '母婴', '苏州 园区', 1960, 880, 42, 0, 0, '图文', 0, 128, 0, '新手妈妈互助', null, 84, 3, ['辅食', '收纳', '宝妈经验']],
    ['考研自习桌面布置：少而稳定更重要', '桌面只留台灯、水杯、计时器和当天资料。把手机放到够不到的地方，专注感会明显提升。', 'https://images.unsplash.com/photo-1456324504439-367cee3b3c32?auto=format&fit=crop&w=900&q=85', '学习', '武汉 洪山', 2750, 1220, 63, 0, 1, '图文', 0, 201, 0, '高效学习打卡', null, 87, 2, ['学习桌面', '考研', '专注']]
  ];
  for (const [title, content, cover, category, location, likes, saves, commentsCount, liked, saved, contentType, videoDuration, shares, featured, topic, productId, score, userId, tags] of notes) {
    const noteId = insertNote.run({
      user_id: userId,
      title,
      content,
      cover,
      category,
      location,
      likes,
      saves,
      comments_count: commentsCount,
      liked,
      saved,
      content_type: contentType,
      video_duration: videoDuration,
      shares,
      featured,
      official_topic: topic,
      product_id: productId,
      quality_score: score,
      created_at: new Date(Date.now() - noteIdOffset() * 3600_000).toISOString()
    }).lastInsertRowid;
    tags.forEach((tag) => insertTag.run(noteId, tag));
    insertComment.run(noteId, 2, '这条很实用，已经收藏准备照着做。', new Date().toISOString());
  }
}

function noteIdOffset() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM notes').get();
  return row.count + 1;
}

const messageCount = db.prepare('SELECT COUNT(*) AS count FROM messages').get().count;
if (messageCount === 0) {
  const insertMessage = db.prepare(`
    INSERT INTO messages (type, title, body, unread, pinned, created_at)
    VALUES (@type, @title, @body, @unread, @pinned, @created_at)
  `);
  [
    ['互动通知', '棠梨收藏了你的笔记', '你的「周末野餐清单」被收藏，继续分享真实体验吧。', 1, 1],
    ['私信消息', '阿森发来私信', '这周的城市漫游话题可以一起参加。', 1, 0],
    ['系统通知', '发布审核已通过', '你的笔记符合社区规范，已进入初始流量池。', 0, 0],
    ['商业通知', '达人专属价邀约', '便携冷萃咖啡杯正在招募真实测评创作者。', 1, 0]
  ].forEach(([type, title, body, unread, pinned], index) => {
    insertMessage.run({
      type,
      title,
      body,
      unread,
      pinned,
      created_at: new Date(Date.now() - index * 7200_000).toISOString()
    });
  });
}

export const categories = ['推荐', '美妆', '穿搭', '美食', '家居', '旅行', '学习', '母婴'];

export function mapProduct(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    image: row.image,
    price: row.price,
    originalPrice: row.original_price,
    rating: row.rating,
    sales: row.sales,
    coupon: row.coupon,
    description: row.description
  };
}

export function mapNote(row) {
  const tags = db.prepare('SELECT name FROM tags WHERE note_id = ? ORDER BY id').all(row.id).map((tag) => tag.name);
  const product = row.product_id ? mapProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(row.product_id)) : null;
  const followed = Boolean(db.prepare('SELECT 1 FROM follows WHERE follower_id = 1 AND following_id = ?').get(row.user_id));
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    cover: row.cover,
    category: row.category,
    location: row.location,
    likes: row.likes,
    saves: row.saves,
    shares: row.shares || 0,
    commentsCount: row.comments_count,
    liked: Boolean(row.liked),
    saved: Boolean(row.saved),
    contentType: row.content_type || '图文',
    videoDuration: row.video_duration || 0,
    featured: Boolean(row.featured),
    officialTopic: row.official_topic || '',
    qualityScore: row.quality_score || 70,
    auditStatus: row.audit_status || '已通过',
    createdAt: row.created_at,
    tags,
    product,
    author: {
      id: row.user_id,
      name: row.name,
      handle: row.handle,
      avatar: row.avatar,
      bio: row.bio,
      followed
    }
  };
}
