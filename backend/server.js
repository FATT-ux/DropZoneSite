const express = require('express');
const cors = require('cors');
const path = require('path');
const pool = require('./db');
const authRouter = require('./authRouter');
const pagRouter = require('./pagRouter');
const basketRouter = require('./basketRouter');
const favoritesRouter = require('./favoritesRouter');
const authMiddleware = require('./authMiddleware');
const roleMiddleware = require('./roleMiddleware');
const orderController = require('./orderController');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/images', express.static(path.join(__dirname, 'public/images')));
app.use('/auth', authRouter);
app.use('/pag', pagRouter);
app.use('/basket', basketRouter);
app.use('/favorites', favoritesRouter);

// Магазины со странами и флагами
app.get('/api/data', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT s.id, s.name, s.icon, c.name AS country, c.flag 
             FROM shops s 
             JOIN countries c ON s.country_id = c.id 
             ORDER BY s.id`
        );
        res.json(result.rows);
    } catch (err) {
        console.log('Ошибка запроса магазинов:', err);
        res.status(500).send('Ошибка сервера');
    }
});

// Категории одежды
app.get('/api/filter', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, name AS type FROM categories ORDER BY id');
        res.json(result.rows);
    } catch (err) {
        console.log('Ошибка фильтрации:', err);
        res.status(500).json({ message: 'Ошибка на стороне сервера' });
    }
});

app.get('/api/categories/:id/products', async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query(
            'SELECT * FROM products WHERE category_id = $1 ORDER BY id',
            [id]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).send('Ошибка сервера');
    }
});

app.get('/search', async (req, res) => {
    try {
        const { query } = req.query;
        if (!query || query.trim() === '') {
            return res.json({ products: [] });
        }
        const result = await pool.query(
            `SELECT * FROM products
             WHERE name ILIKE $1 OR description ILIKE $1
             ORDER BY id
             LIMIT 10`,
            [`%${query}%`]
        );
        res.json({ products: result.rows, total: result.rows.length });
    } catch (err) {
        console.log('Ошибка поиска:', err);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

app.get('/api/products/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Товар не найден' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

app.get('/api/products/:id/details', async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query(
            `SELECT pd.id, pd.product_id, pd.size_chart, pd.seller_comment,
                    b.name AS brand, m.name AS material, col.name AS color
             FROM product_details pd
             LEFT JOIN brands b ON pd.brand_id = b.id
             LEFT JOIN materials m ON pd.material_id = m.id
             LEFT JOIN colors col ON pd.color_id = col.id
             WHERE pd.product_id = $1`,
            [id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json(null);
        }
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

// Справочники для оформления заказа и админки
app.get('/api/delivery-methods', async (req, res) => {
    const result = await pool.query('SELECT * FROM delivery_methods ORDER BY id');
    res.json(result.rows);
});

app.get('/api/order-statuses', async (req, res) => {
    const result = await pool.query('SELECT * FROM order_statuses ORDER BY id');
    res.json(result.rows);
});

// Заказы покупателя
app.post('/api/orders', authMiddleware, orderController.createOrder);
app.get('/api/orders/my', authMiddleware, orderController.getUserOrders);

// Маршруты АДМИНИСТРАТОРА
app.get('/api/admin/orders', roleMiddleware('admin'), orderController.getAllOrders);
app.patch('/api/admin/orders/:id/status', roleMiddleware('admin'), orderController.updateOrderStatus);
app.get('/api/admin/report', roleMiddleware('admin'), orderController.getSalesReport);

app.post('/api/admin/products', roleMiddleware('admin'), async (req, res) => {
    try {
        const { shop_id, category_id, name, description, price, image, in_stock = true } = req.body;
        const result = await pool.query(
            `INSERT INTO products (shop_id, category_id, name, description, price, image, in_stock)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
            [shop_id, category_id, name, description, price, image || '/images/default.png', in_stock]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка добавления товара' });
    }
});

app.patch('/api/admin/products/:id/stock', roleMiddleware('admin'), async (req, res) => {
    try {
        const { id } = req.params;
        const { in_stock } = req.body;
        await pool.query('UPDATE products SET in_stock = $1 WHERE id = $2', [in_stock, id]);
        res.json({ message: 'Наличие обновлено' });
    } catch (err) {
        res.status(500).json({ message: 'Ошибка обновления наличия' });
    }
});

app.delete('/api/admin/products/:id', roleMiddleware('admin'), async (req, res) => {
    try {
        await pool.query('DELETE FROM products WHERE id = $1', [req.params.id]);
        res.json({ message: 'Товар удалён' });
    } catch (err) {
        res.status(500).json({ message: 'Ошибка удаления товара (возможно, он есть в заказах)' });
    }
});

app.listen(PORT, () => {
    console.log(`Сервер запущен http://localhost:${PORT}`);
});
