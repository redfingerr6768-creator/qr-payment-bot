import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID').format(num);
}

export default function CheckoutPage() {
    const { orderId } = useParams();
    const navigate = useNavigate();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [qrisString, setQrisString] = useState(null);

    useEffect(() => {
        // Fetch order with QRIS string
        fetch(`${API_BASE}/api/orders?id=${orderId}`)
            .then(r => r.json())
            .then(data => {
                setOrder(data);
                // Check if order has qris_string stored, otherwise generate it
                if (data.qris_string) {
                    setQrisString(data.qris_string);
                }
                setLoading(false);
            });
    }, [orderId]);

    // Polling for payment status
    useEffect(() => {
        if (!order || order.status === 'paid') return;

        const interval = setInterval(async () => {
            try {
                const res = await fetch(`${API_BASE}/api/orders?id=${orderId}`);
                const data = await res.json();
                if (data.status === 'paid') {
                    setOrder(data);
                    clearInterval(interval);
                    setTimeout(() => navigate(`/success/${orderId}`), 1500);
                }
            } catch (err) {
                console.error('Polling error', err);
            }
        }, 2000);

        return () => clearInterval(interval);
    }, [order, orderId, navigate]);

    // Generate QRIS string client-side if not available from API
    useEffect(() => {
        if (order && order.total_amount && !qrisString) {
            // Fetch QRIS from a dedicated endpoint
            fetch(`${API_BASE}/api/qris?amount=${order.total_amount}`)
                .then(r => r.json())
                .then(data => {
                    if (data.qris_string) {
                        setQrisString(data.qris_string);
                    }
                })
                .catch(() => { });
        }
    }, [order, qrisString]);

    if (loading) return <div className="container" style={{ padding: '48px 0' }}>Loading...</div>;
    if (!order) return <div className="container" style={{ padding: '48px 0' }}>Order not found</div>;

    const isPaid = order.status === 'paid';

    return (
        <>
            <header className="header">
                <div className="container header-inner">
                    <Link to="/" className="logo">Digital Store</Link>
                </div>
            </header>

            <main className="container">
                <div className="checkout-card">
                    <h2>{isPaid ? 'Payment Complete' : 'Complete Payment'}</h2>

                    {!isPaid && (
                        <>
                            <div className="qr-container">
                                {qrisString ? (
                                    <QRCodeCanvas
                                        value={qrisString}
                                        size={200}
                                        level="H"
                                    />
                                ) : (
                                    <div style={{ width: 200, height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f5f5' }}>
                                        Loading QRIS...
                                    </div>
                                )}
                            </div>
                            <p className="text-center text-muted" style={{ fontSize: '0.85rem', marginBottom: 16 }}>
                                Scan with any e-wallet app
                            </p>
                        </>
                    )}

                    <div className="amount-display">
                        <div className="label">Total Amount</div>
                        <div className="value">Rp {formatRupiah(order.total_amount)}</div>
                        <div className="note">
                            (Rp {formatRupiah(order.amount)} + Rp {order.unique_code} unique code)
                        </div>
                    </div>

                    <div className="text-center mb-4">
                        <span className={`status-badge ${isPaid ? 'status-paid' : 'status-pending'}`}>
                            {isPaid ? 'Paid' : 'Waiting for Payment...'}
                        </span>
                    </div>

                    {isPaid && (
                        <Link to={`/success/${orderId}`} className="btn btn-primary btn-block">
                            Get Download Link
                        </Link>
                    )}

                    <Link to="/" className="btn btn-secondary btn-block mt-4">
                        Cancel
                    </Link>
                </div>
            </main>
        </>
    );
}
