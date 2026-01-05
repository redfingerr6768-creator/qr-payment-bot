import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID').format(num);
}

export default function ProductPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [checkoutLoading, setCheckoutLoading] = useState(false);

    useEffect(() => {
        fetch(`${API_BASE}/api/products?id=${id}`)
            .then(r => r.json())
            .then(data => {
                setProduct(data);
                setLoading(false);
            });
    }, [id]);

    const handleBuy = async () => {
        setCheckoutLoading(true);
        try {
            const res = await fetch(`${API_BASE}/api/orders`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ product_id: product.id })
            });
            const data = await res.json();
            navigate(`/checkout/${data.order_id}`);
        } catch (err) {
            alert('Failed to create order');
        }
        setCheckoutLoading(false);
    };

    if (loading) return <div className="container" style={{ padding: '48px 0' }}>Loading...</div>;
    if (!product) return <div className="container" style={{ padding: '48px 0' }}>Product not found</div>;

    return (
        <>
            <header className="header">
                <div className="container header-inner">
                    <Link to="/" className="logo">Digital Store</Link>
                    <nav className="nav">
                        <Link to="/">Products</Link>
                        <Link to="/admin">Admin</Link>
                    </nav>
                </div>
            </header>

            <main className="container">
                <div className="product-detail">
                    <div>
                        {product.image_url ? (
                            <img src={product.image_url} alt={product.name} className="product-detail-image" style={{ height: 400, objectFit: 'cover' }} />
                        ) : (
                            <div className="product-detail-image" style={{ height: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999' }}>
                                No Image
                            </div>
                        )}
                    </div>
                    <div className="product-detail-info">
                        {product.category_name && (
                            <div className="category">{product.category_name}</div>
                        )}
                        <h1>{product.name}</h1>
                        <div className="price">Rp {formatRupiah(product.price)}</div>
                        <p className="description">{product.description || 'No description available.'}</p>
                        <button
                            className="btn btn-primary btn-block"
                            onClick={handleBuy}
                            disabled={checkoutLoading}
                        >
                            {checkoutLoading ? 'Processing...' : 'Buy Now'}
                        </button>
                        <Link to="/" className="btn btn-secondary btn-block mt-4">
                            Back to Store
                        </Link>
                    </div>
                </div>
            </main>
        </>
    );
}
