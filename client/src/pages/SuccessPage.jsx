import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID').format(num);
}

export default function SuccessPage() {
    const { orderId } = useParams();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`${API_BASE}/api/orders/${orderId}`)
            .then(r => r.json())
            .then(data => {
                setOrder(data);
                setLoading(false);
            });
    }, [orderId]);

    if (loading) return <div className="container" style={{ padding: '48px 0' }}>Loading...</div>;
    if (!order) return <div className="container" style={{ padding: '48px 0' }}>Order not found</div>;
    if (order.status !== 'paid') return <div className="container" style={{ padding: '48px 0' }}>Payment not completed</div>;

    return (
        <>
            <header className="header">
                <div className="container header-inner">
                    <Link to="/" className="logo">Digital Store</Link>
                </div>
            </header>

            <main className="container">
                <div className="checkout-card success-card">
                    <div className="success-icon">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                            <polyline points="20,6 9,17 4,12" />
                        </svg>
                    </div>
                    <h2>Payment Successful</h2>
                    <p>Thank you for your purchase. Your download is ready.</p>

                    <div style={{ background: '#f5f5f5', padding: 16, borderRadius: 8, marginBottom: 24 }}>
                        <div style={{ fontSize: '0.85rem', color: '#666', marginBottom: 4 }}>Product</div>
                        <div style={{ fontWeight: 500 }}>{order.product_name}</div>
                        <div style={{ fontSize: '0.9rem', color: '#666', marginTop: 8 }}>
                            Rp {formatRupiah(order.total_amount)}
                        </div>
                    </div>

                    {order.download_url ? (
                        <a
                            href={order.download_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-primary btn-block"
                        >
                            Download Now
                        </a>
                    ) : (
                        <p className="text-muted">Download link not available</p>
                    )}

                    <Link to="/" className="btn btn-secondary btn-block mt-4">
                        Back to Store
                    </Link>
                </div>
            </main>
        </>
    );
}
