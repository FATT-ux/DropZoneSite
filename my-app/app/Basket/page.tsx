'use client';
import React, { useEffect, useState } from 'react';
import styles from './Basket.module.css';
import Link from 'next/link';
import api from '../Lib/axios';
import { useBasket } from '../context/BasketContext';

interface Items {
    id: number;
    name: string;
    price: string;
    quantity: number;
    image: string;
}

interface DeliveryMethod {
    id: number;
    name: string;
    cost: number;
}

export default function BasketPage() {
    const [items, setItems] = useState<Items[]>([]);
    const [deliveryMethods, setDeliveryMethods] = useState<DeliveryMethod[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const [recipientName, setRecipientName] = useState('');
    const [phone, setPhone] = useState('');
    const [deliveryMethodId, setDeliveryMethodId] = useState<number>(1);
    const [deliveryAddress, setDeliveryAddress] = useState('');
    const [orderMessage, setOrderMessage] = useState<string | null>(null);

    const { setCountBasket } = useBasket();

    useEffect(() => {
        const fetchBasket = async () => {
            const token = localStorage.getItem('token');
            if (!token) {
                setError("Войдите в аккаунт, чтобы увидеть корзину");
                setLoading(false);
                return;
            }
            try {
                const [basketRes, deliveryRes] = await Promise.all([
                    api.get('/basket', { headers: { Authorization: `Bearer ${token}` } }),
                    api.get('/api/delivery-methods')
                ]);
                setItems(basketRes.data);
                setCountBasket(basketRes.data.length);
                setDeliveryMethods(deliveryRes.data);
                if (deliveryRes.data.length > 0) setDeliveryMethodId(deliveryRes.data[0].id);
            } catch (err) {
                setError('Не удалось загрузить корзину');
            } finally {
                setLoading(false);
            }
        };
        fetchBasket();
    }, [setCountBasket]);

    const remove = async (cartItemId: number) => {
        const token = localStorage.getItem('token');
        try {
            await api.delete(`/basket/${cartItemId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const newItems = items.filter(item => item.id !== cartItemId);
            setItems(newItems);
            setCountBasket(newItems.length);
        } catch (err) {
            console.log("Ошибка удаления", err);
        }
    };

    const handleCheckout = async (e: React.FormEvent) => {
        e.preventDefault();
        setOrderMessage(null);
        const token = localStorage.getItem('token');
        try {
            const res = await api.post('/api/orders', {
                recipient_name: recipientName,
                phone,
                delivery_method_id: deliveryMethodId,
                delivery_address: deliveryAddress
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setItems([]);
            setCountBasket(0);
            setOrderMessage(`Заказ №${res.data.orderId} успешно оформлен! Итоговая сумма: ${res.data.totalPrice} р.`);
        } catch (err: any) {
            setOrderMessage(err.response?.data?.message || 'Ошибка оформления заказа');
        }
    };

    const selectedDelivery = deliveryMethods.find(d => d.id === Number(deliveryMethodId));
    const itemsTotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const grandTotal = itemsTotal + (selectedDelivery ? selectedDelivery.cost : 0);

    return (
        <div className={styles.container}>
            {loading && <p className={styles.message}>Загрузка...</p>}
            {error && !loading && <p className={styles.error}>{error}</p>}

            {orderMessage && (
                <div style={{ padding: '14px', background: '#eef6ff', border: '1px solid #bfdbfe', borderRadius: '8px', marginBottom: '20px' }}>
                    {orderMessage}
                </div>
            )}

            {!loading && !error && items.length === 0 && (
                <div className={styles.empty}>
                    <h3 className={styles.emptyTitle}>В корзине пока пусто</h3>
                    <p className={styles.emptyDesc}>Загляните на главную — собрали там магазины, которые могут вам понравиться</p>
                    <Link href='/' className={styles.emptyBtn}>Перейти на главную</Link>
                </div>
            )}

            {!loading && !error && items.length > 0 && (
                <>
                    <div className={styles.items}>
                        {items.map(item => (
                            <div key={item.id} className={styles.item}>
                                <img src={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}${item.image}`} alt={item.name} className={styles.image} />
                                <div className={styles.info}>
                                    <h3 className={styles.name}>{item.name}</h3>
                                    <p className={styles.price}>{item.price} р.</p>
                                    <p className={styles.quantity}>Количество: {item.quantity}</p>
                                </div>
                                <button className={styles.removeBtn} onClick={() => remove(item.id)}>Удалить</button>
                            </div>
                        ))}
                    </div>

                    <form onSubmit={handleCheckout} style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '450px' }}>
                        <h3>Оформление заказа</h3>
                        <input
                            type="text"
                            placeholder="Имя получателя *"
                            value={recipientName}
                            onChange={e => setRecipientName(e.target.value)}
                            required
                            style={{ padding: '10px', borderRadius: '6px', border: '1px solid #ccc' }}
                        />
                        <input
                            type="tel"
                            placeholder="Телефон получателя *"
                            value={phone}
                            onChange={e => setPhone(e.target.value)}
                            required
                            style={{ padding: '10px', borderRadius: '6px', border: '1px solid #ccc' }}
                        />
                        <select
                            value={deliveryMethodId}
                            onChange={e => setDeliveryMethodId(Number(e.target.value))}
                            style={{ padding: '10px', borderRadius: '6px', border: '1px solid #ccc' }}
                        >
                            {deliveryMethods.map(m => (
                                <option key={m.id} value={m.id}>{m.name} ({m.cost} р.)</option>
                            ))}
                        </select>
                        {selectedDelivery && selectedDelivery.cost > 0 && (
                            <input
                                type="text"
                                placeholder="Адрес доставки *"
                                value={deliveryAddress}
                                onChange={e => setDeliveryAddress(e.target.value)}
                                required
                                style={{ padding: '10px', borderRadius: '6px', border: '1px solid #ccc' }}
                            />
                        )}
                        <div className={styles.total}>
                            <span>Итого с доставкой:</span>
                            <span className={styles.totalPrice}>{grandTotal} р.</span>
                        </div>
                        <button type="submit" className={styles.emptyBtn} style={{ cursor: 'pointer', border: 'none' }}>
                            Подтвердить заказ
                        </button>
                    </form>
                </>
            )}
        </div>
    );
}
