import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';

const API_BASE = import.meta.env.PROD ? '' : 'http://localhost:7000';

export default function AdminCategories() {
    const [categories, setCategories] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [form, setForm] = useState({ name: '', slug: '' });

    const fetchData = () => {
        fetch(`${API_BASE}/api/categories`).then(r => r.json()).then(setCategories);
    };

    useEffect(() => { fetchData(); }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        await fetch(`${API_BASE}/api/admin/categories`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form)
        });
        setShowModal(false);
        setForm({ name: '', slug: '' });
        fetchData();
    };

    const handleDelete = async (id) => {
        if (!confirm('Delete this category?')) return;
        await fetch(`${API_BASE}/api/admin/categories/${id}`, { method: 'DELETE' });
        fetchData();
    };

    return (
        <>
            <div className="admin-header">
                <h1>Categories</h1>
                <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                    <Plus size={18} /> Add Category
                </button>
            </div>

            <div className="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Slug</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {categories.map(c => (
                            <tr key={c.id}>
                                <td>{c.name}</td>
                                <td>{c.slug}</td>
                                <td>
                                    <button className="btn btn-secondary" style={{ padding: '6px 12px' }} onClick={() => handleDelete(c.id)}>
                                        <Trash2 size={14} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {categories.length === 0 && (
                            <tr><td colSpan="3" className="text-center text-muted">No categories yet</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {showModal && (
                <div className="modal-overlay" onClick={() => setShowModal(false)}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <h2>Add Category</h2>
                        <form onSubmit={handleSubmit}>
                            <div className="form-group">
                                <label>Name</label>
                                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                            </div>
                            <div className="form-group">
                                <label>Slug</label>
                                <input value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} placeholder="e.g. ebooks" required />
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
