'use client'
import React, { useEffect, useState } from 'react'
import styles from './profile.module.css'
import { FaHeart, FaUserCircle, FaSignOutAlt } from "react-icons/fa";
import { RiShoppingBasketLine } from "react-icons/ri";
import { IoQrCodeSharp } from "react-icons/io5";
import { useFavorites } from '../context/FavoritesContext';
import { useBasket } from '../context/BasketContext';
import Link from 'next/link';
import api from '../Lib/axios';

interface User {
    username: string;
    id: number;
    email: string;
    role?: string;
}

export default function ProfilePage() {
    const { countFavorites } = useFavorites();
    const { countBasket } = useBasket();

    const [user, setUser] = useState<User | null>(null);
    const [orders, setOrders] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    useEffect(() => {
        const localUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');
        if (localUser) {
            setUser(JSON.parse(localUser));
        }
        if (token) {
            api.get('/api/orders/my', { headers: { Authorization: `Bearer ${token}` } })
                .then(res => setOrders(res.data))
                .catch(err => console.error(err))
                .finally(() => setIsLoading(false));
        } else {
            setIsLoading(false);
        }
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);
        window.location.href = '/';
    };

    if (isLoading) return <div className={styles.container}><p>Загрузка...</p></div>;
    if (!user) return <div className={styles.container}><p className={styles.errorMessage}>Войдите в аккаунт, чтобы просмотреть профиль</p></div>;

    return (
        <div className={styles.container}>
            <div className={styles.bgWatermark}>DropZone</div>

            <div className={styles.profileHeader}>
                <FaUserCircle className={styles.avatarDeff} />
                <div className={styles.userInfo}>
                    <h1 className={styles.name}>{user.username} {user.role === 'admin' && '(Администратор)'}</h1>
                    <p className={styles.email}>{user.email}</p>
                </div>
                {user.role === 'admin' && (
                    <Link
                        href="/admin"
                        style={{ padding: '10px 16px', background: '#111', color: '#fff', borderRadius: '8px', textDecoration: 'none', marginRight: '10px' }}
                    >
                        Админ-панель
                    </Link>
                )}
                <button onClick={handleLogout} className={styles.logoutBtn} title="Выйти">
                    <FaSignOutAlt /> Выйти
                </button>
            </div>

            <div className={styles.block}>
                <Link href='/Favorites' className={styles.blockDesc}>
                    <div className={styles.blockInfo}>
                        <p className={styles.blockText}>Избранное</p>
                        <p className={styles.blockTextWrapper}>{countFavorites} товаров</p>
                    </div>
                    <FaHeart className={styles.icons} />
                </Link>

                <div className={styles.blockDesc}>
                    <div className={styles.blockInfo}>
                        <p className={styles.blockText}>Заказы</p>
                        <p className={styles.blockTextWrapper}>{orders.length} всего</p>
                    </div>
                    <IoQrCodeSharp className={styles.icons} />
                </div>

                <Link href='/Basket' className={styles.blockDesc}>
                    <div className={styles.blockInfo}>
                        <p className={styles.blockText}>Корзина</p>
                        <p className={styles.blockTextWrapper}>{countBasket} всего</p>
                    </div>
                    <RiShoppingBasketLine className={styles.icons} />
                </Link>
            </div>

            <div style={{ marginTop: '32px' }}>
                <h2>Мои заказы</h2>
                {orders.length === 0 ? (
                    <p style={{ marginTop: '8px', color: '#666' }}>У вас пока нет оформленных заказов.</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                        {orders.map(order => (
                            <div key={order.id} style={{ padding: '16px', border: '1px solid #e5e7eb', borderRadius: '10px', background: '#fff' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                                    <span>Заказ №{order.id} — {order.status}</span>
                                    <span>{order.total_price} р.</span>
                                </div>
                                <p style={{ fontSize: '14px', color: '#555', marginTop: '4px' }}>
                                    Способ получения: {order.delivery_method} {order.delivery_address && `(${order.delivery_address})`}
                                </p>
                                <ul style={{ marginTop: '8px', paddingLeft: '20px', fontSize: '14px' }}>
                                    {order.items?.map((item: any, idx: number) => (
                                        <li key={idx}>{item.name} — {item.quantity} шт. × {item.price} р.</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
