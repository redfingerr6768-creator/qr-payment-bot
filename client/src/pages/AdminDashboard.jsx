import { useState, useEffect } from 'react';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID').format(num);
}

export default function AdminDashboard() {
    const [stats, setStats] = useState({ products: 0, orders: 0, revenue: 0 });

    useEffect(() => {
        Promise.all([
            fetch(`${API_BASE}/api/admin/products`).then(r => r.json()),
            fetch(`${API_BASE}/api/admin/orders`).then(r => r.json())
        ]).then(([products, orders]) => {
            const paidOrders = orders.filter(o => o.status === 'paid');
            const revenue = paidOrders.reduce((sum, o) => sum + o.total_amount, 0);
            setStats({
                products: products.length,
                orders: orders.length,
                revenue
            });
        });
    }, []);

    return (
        <>
            <div className="admin-header">
                <h1>Dashboard</h1>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
                <div style={{ background: 'white', padding: 24, borderRadius: 8, border: '1px solid #e5e5e5' }}>
                    <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: 8 }}>Total Products</div>
                    <div style={{ fontSize: '2rem', fontWeight: 600 }}>{stats.products}</div>
                </div>
                <div style={{ background: 'white', padding: 24, borderRadius: 8, border: '1px solid #e5e5e5' }}>
                    <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: 8 }}>Total Orders</div>
                    <div style={{ fontSize: '2rem', fontWeight: 600 }}>{stats.orders}</div>
                </div>
                <div style={{ background: 'white', padding: 24, borderRadius: 8, border: '1px solid #e5e5e5' }}>
                    <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: 8 }}>Revenue</div>
                    <div style={{ fontSize: '2rem', fontWeight: 600 }}>Rp {formatRupiah(stats.revenue)}</div>
                </div>
            </div>
        </>
    );
}
