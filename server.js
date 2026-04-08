const express = require('express');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'medtech_secret_key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 1000 * 60 * 60 * 24 }
}));

const isAuthenticated = (req, res, next) => {
  if (req.session.user) return next();
  res.status(401).json({ error: 'Не авторизован' });
};

const isAdmin = (req, res, next) => {
  if (req.session.user && req.session.user.role === 'admin') return next();
  res.status(403).json({ error: 'Доступ запрещён' });
};

app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Заполните все поля' });
  }
  try {
    const existing = await db.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) return res.status(400).json({ error: 'Email уже используется' });

    const hashed = bcrypt.hashSync(password, 10);
    const result = await db.run(
      'INSERT INTO users (name, email, password, role, registered) VALUES (?, ?, ?, ?, ?)',
      [name, email, hashed, 'user', new Date().toISOString().split('T')[0]]
    );
    const user = { id: result.lastID, name, email, role: 'user' };
    req.session.user = user;
    res.json({ user, message: 'Регистрация успешна' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) return res.status(401).json({ error: 'Неверный email или пароль' });

    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Неверный email или пароль' });

    const sessionUser = { id: user.id, name: user.name, email: user.email, role: user.role };
    req.session.user = sessionUser;
    res.json({ user: sessionUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Вы вышли' });
});

app.get('/api/me', (req, res) => {
  if (req.session.user) res.json(req.session.user);
  else res.status(401).json({ error: 'Не авторизован' });
});

app.get('/api/products', async (req, res) => {
  try {
    const products = await db.all('SELECT * FROM products');
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await db.get('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!product) return res.status(404).json({ error: 'Товар не найден' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/cart', (req, res) => {
  if (!req.session.cart) req.session.cart = [];
  res.json(req.session.cart);
});

app.post('/api/cart/add', (req, res) => {
  const { productId, quantity = 1 } = req.body;
  if (!productId) return res.status(400).json({ error: 'Нет ID товара' });
  if (!req.session.cart) req.session.cart = [];

  const existing = req.session.cart.find(item => item.id == productId);
  if (existing) {
    existing.quantity += quantity;
    return res.json(req.session.cart);
  }

  db.get('SELECT id, name, price, image FROM products WHERE id = ?', [productId])
    .then(product => {
      if (!product) return res.status(404).json({ error: 'Товар не найден' });
      req.session.cart.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        quantity
      });
      res.json(req.session.cart);
    })
    .catch(err => res.status(500).json({ error: err.message }));
});

app.post('/api/cart/update', (req, res) => {
  const { productId, quantity } = req.body;
  if (!req.session.cart) req.session.cart = [];
  const item = req.session.cart.find(i => i.id == productId);
  if (item) {
    if (quantity <= 0) {
      req.session.cart = req.session.cart.filter(i => i.id != productId);
    } else {
      item.quantity = quantity;
    }
  }
  res.json(req.session.cart);
});

app.post('/api/cart/remove', (req, res) => {
  const { productId } = req.body;
  if (req.session.cart) {
    req.session.cart = req.session.cart.filter(i => i.id != productId);
  }
  res.json(req.session.cart);
});

app.post('/api/orders', isAuthenticated, async (req, res) => {
  const cart = req.session.cart || [];
  if (cart.length === 0) return res.status(400).json({ error: 'Корзина пуста' });

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const userId = req.session.user.id;
  const orderItems = JSON.stringify(cart.map(i => ({ id: i.id, name: i.name, quantity: i.quantity, price: i.price })));

  try {
    const result = await db.run(
      'INSERT INTO orders (user_id, total, status, items, date) VALUES (?, ?, ?, ?, ?)',
      [userId, total, 'pending', orderItems, new Date().toISOString()]
    );
    req.session.cart = [];
    res.json({ orderId: result.lastID, message: 'Заказ оформлен' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Ошибка при создании заказа' });
  }
});

app.get('/api/admin/stats', isAdmin, async (req, res) => {
  try {
    const totalProducts = await db.get('SELECT COUNT(*) as count FROM products');
    const totalOrders = await db.get('SELECT COUNT(*) as count FROM orders');
    const totalUsers = await db.get('SELECT COUNT(*) as count FROM users');
    const revenue = await db.get('SELECT SUM(total) as sum FROM orders');
    res.json({
      products: totalProducts.count,
      orders: totalOrders.count,
      users: totalUsers.count,
      revenue: revenue.sum || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/orders', isAdmin, async (req, res) => {
  try {
    const orders = await db.all(`
      SELECT o.*, u.name as user_name 
      FROM orders o 
      JOIN users u ON o.user_id = u.id 
      ORDER BY o.id DESC
    `);
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/orders/:id/status', isAdmin, async (req, res) => {
  const { status } = req.body;
  if (!['pending', 'shipped', 'completed'].includes(status)) {
    return res.status(400).json({ error: 'Неверный статус' });
  }
  try {
    await db.run('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: 'Статус обновлён' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/products', isAdmin, async (req, res) => {
  try {
    const products = await db.all('SELECT * FROM products');
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/products', isAdmin, async (req, res) => {
  const { name, price, category, image, description, specs, features } = req.body;
  if (price <= 0) {
    return res.status(400).json({ error: 'Цена должна быть больше 0' });
  }
  try {
    const result = await db.run(
      `INSERT INTO products (name, price, category, image, description, specs, features) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, price, category, image, description, JSON.stringify(specs || []), JSON.stringify(features || [])]
    );
    res.json({ id: result.lastID, message: 'Товар добавлен' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/products/:id', isAdmin, async (req, res) => {
  const { name, price, category, image, description, specs, features } = req.body;
  if (price <= 0) {
    return res.status(400).json({ error: 'Цена должна быть больше 0' });
  }
  try {
    await db.run(
      `UPDATE products SET name = ?, price = ?, category = ?, image = ?, description = ?, specs = ?, features = ? WHERE id = ?`,
      [name, price, category, image, description, JSON.stringify(specs || []), JSON.stringify(features || []), req.params.id]
    );
    res.json({ message: 'Товар обновлён' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/products/:id', isAdmin, async (req, res) => {
  try {
    await db.run('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Товар удалён' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/users', isAdmin, async (req, res) => {
  try {
    const users = await db.all('SELECT id, name, email, role, registered FROM users');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/settings', isAdmin, async (req, res) => {
  try {
    const rows = await db.all('SELECT key, value FROM settings');
    const settings = {};
    rows.forEach(row => { settings[row.key] = row.value; });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/settings', isAdmin, async (req, res) => {
  const { site_name, site_email, currency } = req.body;
  try {
    await db.run('UPDATE settings SET value = ? WHERE key = ?', [site_name, 'site_name']);
    await db.run('UPDATE settings SET value = ? WHERE key = ?', [site_email, 'site_email']);
    await db.run('UPDATE settings SET value = ? WHERE key = ?', [currency, 'currency']);
    res.json({ message: 'Настройки сохранены' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/user/orders', isAuthenticated, async (req, res) => {
  try {
    const orders = await db.all(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC',
      [req.session.user.id]
    );
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/profile', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'profile.html'));
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'views', 'index.html')));
app.get('/catalog', (req, res) => res.sendFile(path.join(__dirname, 'views', 'catalog.html')));
app.get('/product/:id', (req, res) => res.sendFile(path.join(__dirname, 'views', 'product-detail.html')));
app.get('/cart', (req, res) => res.sendFile(path.join(__dirname, 'views', 'cart.html')));
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'views', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'views', 'register.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin.html')));
app.get('/about', (req, res) => res.sendFile(path.join(__dirname, 'views', 'about.html')));
app.get('/services', (req, res) => res.sendFile(path.join(__dirname, 'views', 'services.html')));
app.get('/contacts', (req, res) => res.sendFile(path.join(__dirname, 'views', 'contacts.html')));

// Личный кабинет - страница
app.get('/profile', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'profile.html'));
});

// API: получить заказы текущего пользователя
app.get('/api/user/orders', isAuthenticated, async (req, res) => {
    try {
        const orders = await db.all(
            'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC',
            [req.session.user.id]
        );
        res.json(orders);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => {
  console.log(`Сервер запущен на http://localhost:${PORT}`);
});
// Получение настроек
app.get('/api/admin/settings', isAdmin, async (req, res) => {
  try {
    const rows = await db.all('SELECT key, value FROM settings');
    const settings = {};
    rows.forEach(row => { settings[row.key] = row.value; });
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});



// Сохранение настроек
app.put('/api/admin/settings', isAdmin, async (req, res) => {
  const { site_name, site_email, currency } = req.body;
  try {
    await db.run('UPDATE settings SET value = ? WHERE key = ?', [site_name, 'site_name']);
    await db.run('UPDATE settings SET value = ? WHERE key = ?', [site_email, 'site_email']);
    await db.run('UPDATE settings SET value = ? WHERE key = ?', [currency, 'currency']);
    res.json({ message: 'Настройки сохранены' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});