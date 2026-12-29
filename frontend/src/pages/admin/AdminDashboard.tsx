import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/api';
import { StatCard } from '../../components/ui/Card';
import Button from '../../components/ui/Button';

const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get('/dashboard/admin');
        setData(res.data.data);
      } catch (err: any) {
        setError(err.message || 'Failed to load dashboard');
        setData(null);
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="card text-center py-12">
        <p className="text-red-500 mb-2">Failed to load dashboard</p>
        <p className="text-sm text-gray-400">{error}</p>
        <Button variant="outline" className="mt-4" onClick={() => { setLoading(true); setError(''); setData(null); (window as any).location.reload(); }}>
          Retry
        </Button>
      </div>
    );
  }

  const stats = [
    { title: 'Total Users', value: data?.totalUsers ?? 0, icon: '👤', color: 'blue' as const },
    { title: 'Total Tests', value: data?.totalTests ?? 0, icon: '🧪', color: 'teal' as const },
    { title: 'Collections', value: data?.totalCollections ?? 0, icon: '📋', color: 'green' as const },
    { title: "Today's Collections", value: data?.todayCollections ?? 0, icon: '📅', color: 'purple' as const },
  ];

  const moneyStats = [
    { title: 'Total Revenue', value: `₹${data?.totalRevenue ?? 0}`, icon: '💰', color: 'blue' as const },
    { title: 'Amount Paid', value: `₹${data?.totalPaid ?? 0}`, icon: '✅', color: 'green' as const },
    { title: 'Amount Pending', value: `₹${data?.totalPending ?? 0}`, icon: '⏳', color: 'red' as const },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-gray-500">Manage your lab operations</p>
        </div>
        <Link to="/admin/tests"><Button>+ Manage Tests</Button></Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        {stats.map((s) => (
          <StatCard key={s.title} title={s.title} value={s.value} color={s.color} icon={<span className="text-xl">{s.icon}</span>} />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        {moneyStats.map((s) => (
          <StatCard key={s.title} title={s.title} value={s.value} color={s.color} icon={<span className="text-xl">{s.icon}</span>} />
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'New Collection', to: '/collections/new', icon: '➕' },
          { label: 'Add Test', to: '/admin/tests', icon: '🧪' },
          { label: 'View Staff', to: '/admin/staff', icon: '👥' },
          { label: 'View Reports', to: '/admin/reports', icon: '📈' },
        ].map((a) => (
          <Link key={a.label} to={a.to}
            className="bg-white rounded-xl border border-gray-200 p-4 text-center hover:shadow-md hover:border-primary-300 transition-all">
            <div className="text-2xl mb-1">{a.icon}</div>
            <p className="text-sm font-medium text-gray-700">{a.label}</p>
          </Link>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">Recent Activity</h2>
        {data?.recentActivity && data.recentActivity.length > 0 ? (
          <div className="space-y-3">
            {data.recentActivity.slice(0, 10).map((act: any, i: number) => (
              <div key={i} className="flex items-center gap-3 text-sm">
                <div className="w-2 h-2 bg-primary-500 rounded-full flex-shrink-0" />
                <span className="text-gray-700 flex-1">{act.details || act.action}</span>
                <span className="text-gray-400 text-xs whitespace-nowrap">
                  {act.created_at ? new Date(act.created_at + 'Z').toLocaleString() : ''}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400">No recent activity.</p>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
