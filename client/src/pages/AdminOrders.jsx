import { useState, useEffect } from 'react';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID').format(num);
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('id-ID');
}

export default function AdminOrders() {
    const [orders, setOrders] = useState([]);

    useEffect(() => {
        fetch(`${API_BASE}/api/admin/orders`).then(r => r.json()).then(setOrders);
    }, []);

    return (
        <>
            <div className="admin-header">
                <h1>Orders</h1>
            </div>

            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Product</th>
                            <th>Amount</th>
                            <th>Status</th>
                            <th>Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {orders.map(o => (
                            <tr key={o.id}>
                                <td>#{o.id}</td>
                                <td>{o.product_name || '-'}</td>
                                <td>Rp {formatRupiah(o.total_amount)}</td>
                                <td>
                                    <span className={`status-badge ${o.status === 'paid' ? 'status-paid' : 'status-pending'}`}>
                                        {o.status}
                                    </span>
                                </td>
                                <td>{formatDate(o.created_at)}</td>
                            </tr>
                        ))}
                        {orders.length === 0 && (
                            <tr><td colSpan="5" className="text-center text-muted">No orders yet</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </>
    );
}
