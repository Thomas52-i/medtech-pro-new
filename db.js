const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

db.runAsync = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

db.getAsync = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

db.allAsync = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const initDb = async () => {
  await db.runAsync(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      registered TEXT
    )
  `);

  await db.runAsync(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      category TEXT NOT NULL,
      image TEXT,
      description TEXT,
      specs TEXT,
      features TEXT
    )
  `);

  await db.runAsync(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      total INTEGER NOT NULL,
      status TEXT DEFAULT 'pending',
      items TEXT,
      date TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  const adminExists = await db.getAsync('SELECT id FROM users WHERE email = ?', ['admin@medtechpro.ru']);
  if (!adminExists) {
    const hashed = bcrypt.hashSync('admin', 10);
    await db.runAsync(
      'INSERT INTO users (name, email, password, role, registered) VALUES (?, ?, ?, ?, ?)',
      ['Администратор', 'admin@medtechpro.ru', hashed, 'admin', new Date().toISOString().split('T')[0]]
    );
  }

  const productCount = await db.getAsync('SELECT COUNT(*) as cnt FROM products');
  if (productCount.cnt === 0) {
    const sampleProducts = [
      {
        name: 'ЭКГ аппарат CardioMax',
        price: 125000,
        category: 'diagnostic',
        image: '',
        description: 'Современный электрокардиограф с 12-канальной системой регистрации.',
        specs: ['12 отведений ЭКГ', 'Цветной ЖК-дисплей 10.4"', 'Встроенный принтер'],
        features: ['Высокая точность', 'Простота использования']
      },
      {
        name: 'Дефибриллятор LifeSave',
        price: 89000,
        category: 'reanimation',
        image: '',
        description: 'Автоматический наружный дефибриллятор.',
        specs: ['Энергия разряда: 150-360 Дж', 'Время зарядки: < 8 секунд'],
        features: ['Портативность', 'Голосовые подсказки']
      }
    ];
    for (const p of sampleProducts) {
      await db.runAsync(
        `INSERT INTO products (name, price, category, image, description, specs, features) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [p.name, p.price, p.category, p.image, p.description, JSON.stringify(p.specs), JSON.stringify(p.features)]
      );
    }
  }
await db.runAsync(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  )
`);

// Настройки по умолчанию
const defaultSettings = [
  ['site_name', 'MedTech Pro'],
  ['site_email', 'admin@medtechpro.ru'],
  ['currency', 'RUB']
];
for (const [key, value] of defaultSettings) {
  const exists = await db.getAsync('SELECT 1 FROM settings WHERE key = ?', [key]);
  if (!exists) {
    await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }
}

};

initDb().catch(console.error);

module.exports = {
  run: db.runAsync,
  get: db.getAsync,
  all: db.allAsync
};