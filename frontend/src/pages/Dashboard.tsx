import React, { useState, useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import api from '../utils/api';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import { StatCard } from '../components/ui/Card';
import Button from '../components/ui/Button';

const statusColor = (status: string) => {
  const s = (status || '').toLowerCase();
  if (s.includes('partial')) return 'bg-yellow-100 text-yellow-700';
  if (s.includes('paid')) return 'bg-green-100 text-green-700';
  return 'bg-red-100 text-red-700';
};

const Dashboard: React.FC = () => {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Admin should go to /admin — but check AFTER all hooks
  const shouldRedirect = isAdmin && !authLoading;

  useEffect(() => {
    if (shouldRedirect) return;
    const fetchData = async () => {
      try {
        const res = await api.get('/dashboard/user');
        setData(res.data.data);
      } catch {
        setData(null);
      }
      setLoading(false);
    };
    fetchData();
  }, [shouldRedirect]);

  // Conditional return AFTER all hooks
  if (shouldRedirect) {
    return <Navigate to="/admin" replace />;
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary-600 border-t-transparent" />
        </div>
      </div>
    );
  }

  const collections: any[] = data?.collections || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Hi, {user?.name}</h1>
            <p className="text-sm text-gray-500">Your diagnostic overview</p>
          </div>
          <Link to="/collections/new">
            <Button>+ New Collection</Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
          <StatCard title="Total Collections" value={data?.totalTests ?? 0} color="blue" icon={<span>📋</span>} />
          <StatCard title="Total Amount" value={`₹${data?.totalAmount ?? 0}`} color="teal" icon={<span>💰</span>} />
          <StatCard title="Amount Paid" value={`₹${data?.totalPaid ?? 0}`} color="green" icon={<span>✅</span>} />
          <StatCard title="Remaining" value={`₹${data?.totalRemaining ?? 0}`} color="red" icon={<span>⏳</span>} />
        </div>

        <h2 className="text-lg font-semibold text-gray-800 mb-4">Collection History</h2>

        {collections.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-4xl mb-3">🧪</p>
            <p className="text-gray-500 mb-1 font-medium">No collections yet</p>
            <p className="text-sm text-gray-400 mb-4">Get started by creating your first sample collection</p>
            <Link to="/collections/new"><Button>Start a Collection</Button></Link>
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-3 font-medium text-gray-500">ID</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Date</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Collector</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Amount</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Paid</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Remaining</th>
                  <th className="text-center py-3 px-3 font-medium text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody>
                {collections.map((c: any, i: number) => (
                  <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-3 px-3 font-mono text-xs text-primary-600">{c.collection_id}</td>
                    <td className="py-3 px-3">{c.collection_date || '—'}</td>
                    <td className="py-3 px-3">{c.collector_name || '—'}</td>
                    <td className="py-3 px-3 text-right">₹{c.total_amount}</td>
                    <td className="py-3 px-3 text-right">₹{c.paid_amount || 0}</td>
                    <td className="py-3 px-3 text-right">₹{c.remaining_amount || 0}</td>
                    <td className="py-3 px-3 text-center">
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${statusColor(c.payment_status)}`}>
                        {c.payment_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
