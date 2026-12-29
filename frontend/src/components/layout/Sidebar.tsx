import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const navItems = [
  { label: 'Dashboard', to: '/admin', icon: '📊' },
  { label: 'Tests', to: '/admin/tests', icon: '🧪' },
  { label: 'Properties', to: '/admin/properties', icon: '🏠' },
  { label: 'Staff', to: '/admin/staff', icon: '👥' },
  { label: 'Collections', to: '/admin/collections', icon: '📋' },
  { label: 'Users', to: '/admin/users', icon: '👤' },
  { label: 'Payments', to: '/admin/payments', icon: '💰' },
  { label: 'Reports', to: '/admin/reports', icon: '📈' },
];

const Sidebar: React.FC<SidebarProps> = ({ open, onClose }) => {
  const location = useLocation();
  const { logout, user } = useAuth();

  return (
    <>
      {/* Overlay for mobile */}
      {open && <div className="fixed inset-0 bg-black/30 z-20 lg:hidden" onClick={onClose} />}

      <aside
        className={`fixed lg:static z-30 inset-y-0 left-0 w-64 bg-white border-r border-gray-200 transition-transform lg:transform-none ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center gap-2 px-5 h-16 border-b border-gray-100">
          <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">EL</span>
          </div>
          <span className="font-bold text-gray-800">EasyLab Admin</span>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                location.pathname === item.to
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <span>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-100 bg-white">
          <p className="text-xs text-gray-500 mb-2">Logged in as</p>
          <p className="text-sm font-medium text-gray-800 truncate">{user?.name}</p>
          <button onClick={logout} className="mt-2 text-sm text-red-600 hover:text-red-700 font-medium">
            Logout
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
