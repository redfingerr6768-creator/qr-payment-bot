import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID').format(num);
}

export default function HomePage() {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [activeCategory, setActiveCategory] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            fetch(`${API_BASE}/api/products`).then(r => r.json()),
            fetch(`${API_BASE}/api/categories`).then(r => r.json())
        ]).then(([prods, cats]) => {
            setProducts(prods);
            setCategories(cats);
            setLoading(false);
        });
    }, []);

    const filtered = activeCategory
        ? products.filter(p => p.category_id === activeCategory)
        : products;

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
                <div className="page-title">
                    <h1>Digital Products</h1>
                    <p>Browse our collection of premium digital products</p>
                </div>

                {categories.length > 0 && (
                    <div style={{ marginBottom: 24, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                            className={`btn ${!activeCategory ? 'btn-primary' : 'btn-secondary'}`}
                            onClick={() => setActiveCategory(null)}
                            style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                        >
                            All
                        </button>
                        {categories.map(cat => (
                            <button
                                key={cat.id}
                                className={`btn ${activeCategory === cat.id ? 'btn-primary' : 'btn-secondary'}`}
                                onClick={() => setActiveCategory(cat.id)}
                                style={{ padding: '8px 16px', fontSize: '0.85rem' }}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>
                )}

                {loading ? (
                    <p className="text-muted">Loading...</p>
                ) : filtered.length === 0 ? (
                    <p className="text-muted">No products available</p>
                ) : (
                    <div className="product-grid">
                        {filtered.map(product => (
                            <Link to={`/product/${product.id}`} key={product.id} style={{ textDecoration: 'none' }}>
                                <div className="product-card">
                                    {product.image_url ? (
                                        <img src={product.image_url} alt={product.name} className="product-image" />
                                    ) : (
                                        <div className="product-image-placeholder">No Image</div>
                                    )}
                                    <div className="product-info">
                                        {product.category_name && (
                                            <div className="product-category">{product.category_name}</div>
                                        )}
                                        <h3 className="product-name">{product.name}</h3>
                                        <div className="product-price">Rp {formatRupiah(product.price)}</div>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </main>
        </>
    );
}
