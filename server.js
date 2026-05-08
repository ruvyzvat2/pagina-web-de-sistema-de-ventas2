// server.js — Backend principal del Sistema de Ventas
// Motor: Node.js + Express + MySQL2
// Ejecutar: node server.js

const express  = require('express');
const mysql    = require('mysql2/promise');
const bcrypt   = require('bcrypt');
const jwt      = require('jsonwebtoken');
const cors     = require('cors');
const path     = require('path');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'cambia_esto_en_produccion';

// ── MIDDLEWARE ──────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend'))); // sirve el HTML

// ── CONEXIÓN MYSQL ──────────────────────────────────────────
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     process.env.DB_PORT     || 3306,
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'online_market',
  waitForConnections: true,
  connectionLimit:    10,
});

// Verificar conexión al iniciar
pool.getConnection()
  .then(conn => {
    console.log('✅ Conectado a MySQL correctamente');
    conn.release();
  })
  .catch(err => {
    console.error('❌ Error al conectar a MySQL:', err.message);
    console.log('   Verifica tus credenciales en el archivo .env');
  });

// ── MIDDLEWARE AUTH ─────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token requerido' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
}

// ══════════════════════════════════════════════════════════
//  RUTAS DE AUTENTICACIÓN
// ══════════════════════════════════════════════════════════

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows.length) return res.status(401).json({ error: 'Credenciales inválidas' });

    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Credenciales inválidas' });

    const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '8h' });

    // Guardar sesión en DB
    const expires = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await pool.query('INSERT INTO sessions (user_id, token, expires_at) VALUES (?,?,?)',
      [user.id, token, expires]);

    res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/logout
app.post('/api/auth/logout', authMiddleware, async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  await pool.query('DELETE FROM sessions WHERE token = ?', [token]);
  res.json({ message: 'Sesión cerrada' });
});

// ══════════════════════════════════════════════════════════
//  RUTAS DE PRODUCTOS
// ══════════════════════════════════════════════════════════

// GET /api/products — todos los productos con categoría
app.get('/api/products', async (req, res) => {
  try {
    const { search, category_id } = req.query;
    let sql = `
      SELECT p.*, c.name AS category
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];
    if (search) {
      sql += ' AND (p.name LIKE ? OR p.id LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category_id) {
      sql += ' AND p.category_id = ?';
      params.push(category_id);
    }
    sql += ' ORDER BY p.name';

    const [rows] = await pool.query(sql, params);
    // Agregar código P00X si no existe
    const result = rows.map(p => ({
      ...p,
      code: `P${String(p.id).padStart(3,'0')}`,
      image: '📦'
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/products/:id
app.get('/api/products/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT p.*, c.name AS category FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/products — crear producto
app.post('/api/products', authMiddleware, async (req, res) => {
  try {
    const { name, description, price, category_id, stock, image } = req.body;
    const [result] = await pool.query(
      'INSERT INTO products (name, description, price, category_id, stock, image) VALUES (?,?,?,?,?,?)',
      [name, description, price, category_id, stock || 0, image]
    );
    res.status(201).json({ id: result.insertId, message: 'Producto creado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/products/:id — actualizar producto
app.put('/api/products/:id', authMiddleware, async (req, res) => {
  try {
    const { name, description, price, category_id, stock, image } = req.body;
    await pool.query(
      'UPDATE products SET name=?, description=?, price=?, category_id=?, stock=?, image=? WHERE id=?',
      [name, description, price, category_id, stock, image, req.params.id]
    );
    res.json({ message: 'Producto actualizado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════
//  RUTAS DE CATEGORÍAS
// ══════════════════════════════════════════════════════════

// GET /api/categories
app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM categories ORDER BY name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════
//  RUTAS DE VENTAS (ORDERS)
// ══════════════════════════════════════════════════════════

// GET /api/sales/today — ventas de hoy
app.get('/api/sales/today', async (req, res) => {
  try {
    const [orders] = await pool.query(`
      SELECT o.*, u.name AS client,
        GROUP_CONCAT(p.name SEPARATOR ', ') AS products,
        pay.payment_method AS method
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN products p ON oi.product_id = p.id
      LEFT JOIN payments pay ON pay.order_id = o.id
      WHERE DATE(o.order_date) = CURDATE()
      GROUP BY o.id
      ORDER BY o.order_date DESC
    `);

    const result = orders.map((o, i) => ({
      folio: `V${String(o.id).padStart(4,'0')}`,
      date: new Date(o.order_date).toLocaleString('es-MX'),
      client: o.client || 'Cliente General',
      total: parseFloat(o.total),
      method: o.method || 'efectivo',
      status: o.status,
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sales — historial completo
app.get('/api/sales', authMiddleware, async (req, res) => {
  try {
    const [orders] = await pool.query(`
      SELECT o.*, u.name AS client, pay.payment_method AS method
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN payments pay ON pay.order_id = o.id
      ORDER BY o.order_date DESC
      LIMIT 50
    `);
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sales — crear nueva venta
app.post('/api/sales', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { user_id = 1, shipping_address, items, payment_method = 'credit_card' } = req.body;

    // 1. Crear orden
    const [orderResult] = await conn.query(
      'INSERT INTO orders (user_id, total, status, shipping_address) VALUES (?,0,?,?)',
      [user_id, 'processing', shipping_address || 'Venta en tienda']
    );
    const orderId = orderResult.insertId;

    // 2. Insertar items (el trigger actualiza stock y total automáticamente)
    for (const item of items) {
      await conn.query(
        'INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?,?,?,?)',
        [orderId, item.product_id, item.quantity, item.price]
      );
    }

    // 3. Calcular total real
    const [[{ total }]] = await conn.query(
      'SELECT SUM(quantity * price) AS total FROM order_items WHERE order_id = ?',
      [orderId]
    );
    const finalTotal = parseFloat(total) * 1.16; // + IVA

    await conn.query('UPDATE orders SET total = ? WHERE id = ?', [finalTotal, orderId]);

    // 4. Registrar pago
    await conn.query(
      'INSERT INTO payments (order_id, amount, payment_method, status) VALUES (?,?,?,?)',
      [orderId, finalTotal, payment_method, 'completed']
    );

    await conn.commit();
    res.status(201).json({ order_id: orderId, total: finalTotal, folio: `V${String(orderId).padStart(4,'0')}` });

  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// ══════════════════════════════════════════════════════════
//  RUTAS DE REPORTES
// ══════════════════════════════════════════════════════════

// GET /api/reports/dashboard — métricas del día
app.get('/api/reports/dashboard', async (req, res) => {
  try {
    const [[today]]   = await pool.query(`SELECT COALESCE(SUM(total),0) AS total, COUNT(*) AS count FROM orders WHERE DATE(order_date)=CURDATE()`);
    const [[yesterday]] = await pool.query(`SELECT COALESCE(SUM(total),0) AS total, COUNT(*) AS count FROM orders WHERE DATE(order_date)=DATE_SUB(CURDATE(),INTERVAL 1 DAY)`);
    const [[items]]   = await pool.query(`SELECT COALESCE(SUM(quantity),0) AS items FROM order_items oi JOIN orders o ON oi.order_id=o.id WHERE DATE(o.order_date)=CURDATE()`);

    const pctTotal = yesterday.total > 0 ? (((today.total - yesterday.total) / yesterday.total) * 100).toFixed(0) : 0;
    const pctCount = yesterday.count > 0 ? (((today.count - yesterday.count) / yesterday.count) * 100).toFixed(0) : 0;

    res.json({
      total_hoy:    parseFloat(today.total),
      ventas_hoy:   today.count,
      ticket_prom:  today.count > 0 ? (today.total / today.count).toFixed(2) : 0,
      items_hoy:    items.items,
      pct_total:    pctTotal,
      pct_count:    pctCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════
//  RUTAS DE CLIENTES
// ══════════════════════════════════════════════════════════

// GET /api/clients — todos los clientes
app.get('/api/clients', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM clients ORDER BY name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/clients/:id
app.get('/api/clients/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM clients WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Cliente no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/clients — crear cliente
app.post('/api/clients', authMiddleware, async (req, res) => {
  try {
    const { name, company, email, phone, segment, joined, status, address, purchases, total_spent } = req.body;
    const [result] = await pool.query(
      'INSERT INTO clients (name, company, email, phone, segment, joined, status, address, purchases, total_spent) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [name, company, email, phone, segment, joined, status || 'Activo', address, purchases || 0, total_spent || 0.00]
    );
    res.status(201).json({ id: result.insertId, message: 'Cliente creado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/clients/:id — actualizar cliente
app.put('/api/clients/:id', authMiddleware, async (req, res) => {
  try {
    const { name, company, email, phone, segment, joined, status, address, purchases, total_spent } = req.body;
    await pool.query(
      'UPDATE clients SET name=?, company=?, email=?, phone=?, segment=?, joined=?, status=?, address=?, purchases=?, total_spent=? WHERE id=?',
      [name, company, email, phone, segment, joined, status, address, purchases, total_spent, req.params.id]
    );
    res.json({ message: 'Cliente actualizado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/clients/:id — eliminar cliente
app.delete('/api/clients/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM clients WHERE id = ?', [req.params.id]);
    res.json({ message: 'Cliente eliminado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════
//  RUTAS DE PROVEEDORES
// ══════════════════════════════════════════════════════════

// GET /api/suppliers — todos los proveedores
app.get('/api/suppliers', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM suppliers ORDER BY name');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/suppliers/:id
app.get('/api/suppliers/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM suppliers WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Proveedor no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/suppliers — crear proveedor
app.post('/api/suppliers', authMiddleware, async (req, res) => {
  try {
    const { name, contact, phone, email, category, country, rating, lead_time, address, products, last_order } = req.body;
    const [result] = await pool.query(
      'INSERT INTO suppliers (name, contact, phone, email, category, country, rating, lead_time, address, products, last_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      [name, contact, phone, email, category, country, rating, lead_time, address, products || 0, last_order]
    );
    res.status(201).json({ id: result.insertId, message: 'Proveedor creado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/suppliers/:id — actualizar proveedor
app.put('/api/suppliers/:id', authMiddleware, async (req, res) => {
  try {
    const { name, contact, phone, email, category, country, rating, lead_time, address, products, last_order } = req.body;
    await pool.query(
      'UPDATE suppliers SET name=?, contact=?, phone=?, email=?, category=?, country=?, rating=?, lead_time=?, address=?, products=?, last_order=? WHERE id=?',
      [name, contact, phone, email, category, country, rating, lead_time, address, products, last_order, req.params.id]
    );
    res.json({ message: 'Proveedor actualizado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/suppliers/:id — eliminar proveedor
app.delete('/api/suppliers/:id', authMiddleware, async (req, res) => {
  try {
    await pool.query('DELETE FROM suppliers WHERE id = ?', [req.params.id]);
    res.json({ message: 'Proveedor eliminado' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── RUTA CATCH-ALL → sirve el frontend ─────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

// ── INICIAR SERVIDOR ────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`📊 API disponible en http://localhost:${PORT}/api`);
  console.log(`🌐 Frontend en    http://localhost:${PORT}\n`);
});
