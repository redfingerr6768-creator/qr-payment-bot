import { useState, useEffect } from 'react';
import { Plus, Trash2, Edit } from 'lucide-react';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

function formatRupiah(num) {
    return new Intl.NumberFormat('id-ID').format(num);
}

export default function AdminProducts() {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState({
        name: '', description: '', price: '', category_id: '',
        image_url: '', download_url: '', stock: -1, is_active: 1
    });

    const fetchData = () => {
        fetch(`${API_BASE}/api/admin/products`).then(r => r.json()).then(setProducts);
        fetch(`${API_BASE}/api/categories`).then(r => r.json()).then(setCategories);
    };

    useEffect(() => { fetchData(); }, []);

    const openCreate = () => {
        setEditingId(null);
        setForm({ name: '', description: '', price: '', category_id: '', image_url: '', download_url: '', stock: -1, is_active: 1 });
        setShowModal(true);
    };

    const openEdit = (product) => {
        setEditingId(product.id);
        setForm({
            name: product.name,
            description: product.description || '',
            price: product.price,
            category_id: product.category_id || '',
            image_url: product.image_url || '',
            download_url: product.download_url || '',
            stock: product.stock,
            is_active: product.is_active
        });
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const payload = { ...form, price: parseInt(form.price), stock: parseInt(form.stock) };

        if (editingId) {
            await fetch(`${API_BASE}/api/admin/products/${editingId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } else {
            await fetch(`${API_BASE}/api/admin/products`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        }
        setShowModal(false);
        fetchData();
    };

    const handleDelete = async (id) => {
        if (!confirm('Delete this product?')) return;
        await fetch(`${API_BASE}/api/admin/products/${id}`, { method: 'DELETE' });
        fetchData();
    };

    return (
        <>
            <div className="admin-header">
                <h1>Products</h1>
                <button className="btn btn-primary" onClick={openCreate}>
                    <Plus size={18} /> Add Product
                </button>
            </div>

            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Category</th>
                            <th>Price</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {products.map(p => (
                            <tr key={p.id}>
                                <td>{p.name}</td>
                                <td>{p.category_name || '-'}</td>
                                <td>Rp {formatRupiah(p.price)}</td>
                                <td>
                                    <span className={`status-badge ${p.is_active ? 'status-paid' : 'status-pending'}`}>
                                        {p.is_active ? 'Active' : 'Hidden'}
                                    </span>
                                </td>
                                <td>
                                    <button className="btn btn-secondary" style={{ padding: '6px 12px', marginRight: 8 }} onClick={() => openEdit(p)}>
                                        <Edit size={14} />
                                    </button>
                                    <button className="btn btn-secondary" style={{ padding: '6px 12px' }} onClick={() => handleDelete(p.id)}>
                                        <Trash2 size={14} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {products.length === 0 && (
                            <tr><td colSpan="5" className="text-center text-muted">No products yet</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <h2>{editingId ? 'Edit Product' : 'Add Product'}</h2>
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label>Name</label>
                                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                            </div>
                            <div className="form-group">
                                <label>Description</label>
                                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label>Price (Rp)</label>
                                <input type="number" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
                            </div>
                            <div className="form-group">
                                <label>Category</label>
                                <select value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                                    <option value="">-- No Category --</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Image URL</label>
                                <input value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." />
                            </div>
                            <div className="form-group">
                                <label>Download URL</label>
                                <input value={form.download_url} onChange={e => setForm({ ...form, download_url: e.target.value })} placeholder="https://..." />
                            </div>
                            <div style={{ display: 'flex', gap: 12 }}>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Save</button>
                                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
