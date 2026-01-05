import { useState, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Package, Grid, ShoppingCart, Home } from 'lucide-react';

export default function AdminLayout() {
    const location = useLocation();

    const navItems = [
        { path: '/admin', label: 'Dashboard', icon: Home },
        { path: '/admin/products', label: 'Products', icon: Package },
        { path: '/admin/categories', label: 'Categories', icon: Grid },
        { path: '/admin/orders', label: 'Orders', icon: ShoppingCart },
    ];

    return (
        <div className="admin-layout">
            <aside className="admin-sidebar">
                <h2>Admin Panel</h2>
                <nav className="admin-nav">
                    {navItems.map(item => (
                        <Link
                            key={item.path}
                            to={item.path}
                            className={location.pathname === item.path ? 'active' : ''}
                        >
                            <item.icon size={18} />
                            {item.label}
                        </Link>
                    ))}
                    <hr style={{ border: 'none', borderTop: '1px solid #e5e5e5', margin: '12px 0' }} />
                    <Link to="/">
                        <Home size={18} />
                        Back to Store
                    </Link>
                </nav>
            </aside>
            <main className="admin-content">
                <Outlet />
            </main>
        </div>
    );
}
