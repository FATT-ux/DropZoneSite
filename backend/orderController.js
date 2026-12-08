const pool = require('./db');

const createOrder = async (req, res) => {
    const client = await pool.connect();
    try {
        const userId = req.user.id;
        const { recipient_name, phone, delivery_method_id, delivery_address } = req.body;

        if (!recipient_name || !phone || !delivery_method_id) {
            return res.status(400).json({ message: 'Заполните обязательные поля: получатель, телефон и способ доставки' });
        }

        await client.query('BEGIN');

        const cartRes = await client.query(
            `SELECT c.product_id, c.quantity, p.name, p.price, p.in_stock 
             FROM cart c 
             JOIN products p ON p.id = c.product_id 
             WHERE c.user_id = $1`,
            [userId]
        );

        if (cartRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'Корзина пуста' });
        }

        const outOfStock = cartRes.rows.find(item => !item.in_stock);
        if (outOfStock) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: `Товар "${outOfStock.name}" отсутствует в наличии` });
        }

        const deliveryRes = await client.query('SELECT cost FROM delivery_methods WHERE id = $1', [delivery_method_id]);
        if (deliveryRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ message: 'Некорректный способ доставки' });
        }
        const deliveryCost = deliveryRes.rows[0].cost;

        const itemsTotal = cartRes.rows.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const totalPrice = itemsTotal + deliveryCost;

        const orderRes = await client.query(
            `INSERT INTO orders (user_id, delivery_method_id, recipient_name, phone, delivery_address, total_price)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [userId, delivery_method_id, recipient_name, phone, delivery_address || '', totalPrice]
        );
        const orderId = orderRes.rows[0].id;

        for (const item of cartRes.rows) {
            await client.query(
                `INSERT INTO order_items (order_id, product_id, quantity, price_at_purchase)
                 VALUES ($1, $2, $3, $4)`,
                [orderId, item.product_id, item.quantity, item.price]
            );
        }

        await client.query('DELETE FROM cart WHERE user_id = $1', [userId]);

        await client.query('COMMIT');
        res.status(201).json({ message: 'Заказ успешно оформлен', orderId, totalPrice });
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Ошибка оформления заказа:', err);
        res.status(500).json({ message: 'Ошибка сервера при оформлении заказа' });
    } finally {
        client.release();
    }
};

const getUserOrders = async (req, res) => {
    try {
        const userId = req.user.id;
        const result = await pool.query(
            `SELECT o.id, o.recipient_name, o.phone, o.delivery_address, o.total_price, o.created_at,
                    os.name AS status, dm.name AS delivery_method,
                    json_agg(json_build_object(
                        'name', p.name, 'quantity', oi.quantity, 'price', oi.price_at_purchase
                    )) AS items
             FROM orders o
             JOIN order_statuses os ON o.status_id = os.id
             JOIN delivery_methods dm ON o.delivery_method_id = dm.id
             JOIN order_items oi ON oi.order_id = o.id
             JOIN products p ON p.id = oi.product_id
             WHERE o.user_id = $1
             GROUP BY o.id, os.name, dm.name
             ORDER BY o.created_at DESC`,
            [userId]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка получения заказов' });
    }
};

const getAllOrders = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT o.id, u.username, o.recipient_name, o.phone, o.delivery_address, o.total_price, o.created_at,
                    o.status_id, os.name AS status, dm.name AS delivery_method,
                    json_agg(json_build_object(
                        'name', p.name, 'quantity', oi.quantity, 'price', oi.price_at_purchase
                    )) AS items
             FROM orders o
             JOIN users u ON o.user_id = u.id
             JOIN order_statuses os ON o.status_id = os.id
             JOIN delivery_methods dm ON o.delivery_method_id = dm.id
             JOIN order_items oi ON oi.order_id = o.id
             JOIN products p ON p.id = oi.product_id
             GROUP BY o.id, u.username, os.name, dm.name
             ORDER BY o.created_at DESC`
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка получения всех заказов' });
    }
};

const updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status_id } = req.body;

        const currentRes = await pool.query(
            `SELECT os.name FROM orders o JOIN order_statuses os ON o.status_id = os.id WHERE o.id = $1`,
            [id]
        );
        if (currentRes.rows.length === 0) return res.status(404).json({ message: 'Заказ не найден' });

        const targetRes = await pool.query('SELECT name FROM order_statuses WHERE id = $1', [status_id]);
        const currentStatus = currentRes.rows[0].name;
        const targetStatus = targetRes.rows[0]?.name;

        if (targetStatus === 'Отменён' && ['Передан в доставку', 'Завершён'].includes(currentStatus)) {
            return res.status(400).json({ message: 'Нельзя отменить заказ после передачи в доставку' });
        }

        await pool.query('UPDATE orders SET status_id = $1 WHERE id = $2', [status_id, id]);
        res.json({ message: 'Статус заказа обновлён' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка смены статуса' });
    }
};

const getSalesReport = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT COUNT(DISTINCT o.id) AS completed_orders,
                    COALESCE(SUM(oi.quantity), 0) AS total_items_sold,
                    COALESCE(SUM(o.total_price), 0) AS total_revenue
             FROM orders o
             JOIN order_statuses os ON o.status_id = os.id
             LEFT JOIN order_items oi ON oi.order_id = o.id
             WHERE os.name = 'Завершён'`
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка формирования отчёта' });
    }
};

module.exports = { createOrder, getUserOrders, getAllOrders, updateOrderStatus, getSalesReport };
