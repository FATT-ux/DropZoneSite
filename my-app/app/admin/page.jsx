'use client';
import React, { useEffect, useState } from 'react';
import api from '../Lib/axios';
import styles from './admin.module.css';

export default function AdminPage() {
    const [tab, setTab] = useState('orders');
    const [orders, setOrders] = useState([]);
    const [statuses, setStatuses] = useState([]);
    const [products, setProducts] = useState([]);
    const [shops, setShops] = useState([]);
    const [categories, setCategories] = useState([]);
    const [report, setReport] = useState(null);
    const [error, setError] = useState('');

    const [newProduct, setNewProduct] = useState({
        shop_id: '',
        category_id: '',
        name: '',
        description: '',
        price: '',
        image: ''
    });

    const getAuthHeaders = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });

    const loadAllData = async () => {
        try {
            const [ordersRes, statusesRes, prodRes, shopsRes, catRes, repRes] = await Promise.all([
                api.get('/api/admin/orders', getAuthHeaders()),
                api.get('/api/order-statuses'),
                api.get('/pag/pagination?limit=100'),
                api.get('/api/data'),
                api.get('/api/filter'),
                api.get('/api/admin/report', getAuthHeaders())
            ]);
            setOrders(ordersRes.data);
            setStatuses(statusesRes.data);
            setProducts(prodRes.data.products);
            setShops(shopsRes.data);
            setCategories(catRes.data);
            setReport(repRes.data);
        } catch (err) {
            setError('Доступ запрещён или ошибка авторизации. Войдите под аккаунтом администратора.');
        }
    };

    useEffect(() => {
        loadAllData();
    }, []);

    const handleStatusChange = async (orderId, statusId) => {
        try {
            await api.patch(`/api/admin/orders/${orderId}/status`, { status_id: statusId }, getAuthHeaders());
            loadAllData();
        } catch (err) {
            alert(err.response?.data?.message || 'Ошибка смены статуса');
        }
    };

    const handleAddProduct = async (e) => {
        e.preventDefault();
        try {
            await api.post('/api/admin/products', {
                ...newProduct,
                shop_id: Number(newProduct.shop_id),
                category_id: Number(newProduct.category_id),
                price: Number(newProduct.price)
            }, getAuthHeaders());
            setNewProduct({ shop_id: '', category_id: '', name: '', description: '', price: '', image: '' });
            loadAllData();
        } catch (err) {
            alert('Ошибка при добавлении товара');
        }
    };

    const toggleStock = async (product) => {
        await api.patch(`/api/admin/products/${product.id}/stock`, { in_stock: !product.in_stock }, getAuthHeaders());
        loadAllData();
    };

    const deleteProduct = async (id) => {
        try {
            await api.delete(`/api/admin/products/${id}`, getAuthHeaders());
            loadAllData();
        } catch (err) {
            alert(err.response?.data?.message || 'Ошибка удаления');
        }
    };

    if (error) return <div className={styles.error}>{error}</div>;

    return (
        <div className={styles.container}>
            <h1 className={styles.title}>Панель администратора DropZone</h1>

            <div className={styles.tabs}>
                <button
                    onClick={() => setTab('orders')}
                    className={`${styles.tabBtn} ${tab === 'orders' ? styles.activeTab : ''}`}
                >
                    Управление заказами ({orders.length})
                </button>
                <button
                    onClick={() => setTab('products')}
                    className={`${styles.tabBtn} ${tab === 'products' ? styles.activeTab : ''}`}
                >
                    Управление каталогом ({products.length})
                </button>
                <button
                    onClick={() => setTab('report')}
                    className={`${styles.tabBtn} ${tab === 'report' ? styles.activeTab : ''}`}
                >
                    Отчёт по продажам
                </button>
            </div>

            {tab === 'orders' && (
                <div className={styles.list}>
                    {orders.length === 0 && <p>Заказов пока нет.</p>}
                    {orders.map(order => (
                        <div key={order.id} className={styles.card}>
                            <div className={styles.cardHeader}>
                                <strong>Заказ №{order.id} (Покупатель: {order.username} | {order.recipient_name}, {order.phone})</strong>
                                <select
                                    value={order.status_id}
                                    onChange={e => handleStatusChange(order.id, Number(e.target.value))}
                                    className={styles.statusSelect}
                                >
                                    {statuses.map(s => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                            </div>
                            <p className={styles.cardMeta}>
                                Доставка: {order.delivery_method} {order.delivery_address} | Сумма: <b>{order.total_price} р.</b>
                            </p>
                            <ul className={styles.itemsList}>
                                {order.items?.map((i, idx) => (
                                    <li key={idx}>{i.name} — {i.quantity} шт. × {i.price} р.</li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            )}

            {tab === 'products' && (
                <div>
                    <form onSubmit={handleAddProduct} className={styles.form}>
                        <h3 className={styles.formTitle}>Добавить товар</h3>
                        <select
                            required
                            value={newProduct.shop_id}
                            onChange={e => setNewProduct({ ...newProduct, shop_id: e.target.value })}
                            className={styles.select}
                        >
                            <option value="">Выберите магазин</option>
                            {shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                        <select
                            required
                            value={newProduct.category_id}
                            onChange={e => setNewProduct({ ...newProduct, category_id: e.target.value })}
                            className={styles.select}
                        >
                            <option value="">Выберите категорию</option>
                            {categories.map(c => <option key={c.id} value={c.id}>{c.type}</option>)}
                        </select>
                        <input
                            required
                            placeholder="Название товара"
                            value={newProduct.name}
                            onChange={e => setNewProduct({ ...newProduct, name: e.target.value })}
                            className={styles.input}
                        />
                        <input
                            required
                            type="number"
                            placeholder="Цена (руб.)"
                            value={newProduct.price}
                            onChange={e => setNewProduct({ ...newProduct, price: e.target.value })}
                            className={styles.input}
                        />
                        <input
                            placeholder="Путь к фото (напр. /images/card/jordan.png)"
                            value={newProduct.image}
                            onChange={e => setNewProduct({ ...newProduct, image: e.target.value })}
                            className={styles.input}
                        />
                        <input
                            placeholder="Описание"
                            value={newProduct.description}
                            onChange={e => setNewProduct({ ...newProduct, description: e.target.value })}
                            className={styles.input}
                        />
                        <button type="submit" className={styles.submitBtn}>
                            Создать товар
                        </button>
                    </form>

                    <div className={styles.productList}>
                        {products.map(p => (
                            <div key={p.id} className={styles.productRow}>
                                <span><b>{p.name}</b> ({p.shop_name} / {p.type}) — {p.price} р.</span>
                                <div className={styles.actions}>
                                    <button
                                        onClick={() => toggleStock(p)}
                                        className={`${styles.stockBtn} ${p.in_stock ? styles.inStock : styles.outOfStock}`}
                                    >
                                        {p.in_stock ? 'В наличии' : 'Нет в наличии'}
                                    </button>
                                    <button
                                        onClick={() => deleteProduct(p.id)}
                                        className={styles.deleteBtn}
                                    >
                                        Удалить
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {tab === 'report' && report && (
                <div className={styles.reportCard}>
                    <h3 className={styles.reportTitle}>Сводный отчёт по завершённым продажам</h3>
                    <p className={styles.reportStat}>Завершённых заказов: <b>{report.completed_orders}</b></p>
                    <p className={styles.reportStat}>Продано единиц товара: <b>{report.total_items_sold}</b></p>
                    <p className={styles.reportStat}>Общая выручка: <b>{report.total_revenue} р.</b></p>
                </div>
            )}
        </div>
    );
}


