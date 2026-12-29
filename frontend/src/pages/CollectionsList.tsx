import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/api';
import Navbar from '../components/layout/Navbar';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';

const CollectionsList: React.FC = () => {
  const { isAdmin } = useAuth();
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    fetchCollections();
  }, [statusFilter]);

  const fetchCollections = async () => {
    try {
      const params: any = {};
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/collections', { params });
      let data = res.data.data || [];
      if (search) {
        data = data.filter((c: any) =>
          c.customer_name?.toLowerCase().includes(search.toLowerCase()) ||
          c.collection_id?.toLowerCase().includes(search.toLowerCase()) ||
          c.customer_mobile?.includes(search)
        );
      }
      setCollections(data);
    } catch {
      setCollections([]);
    }
    setLoading(false);
  };

  const statusBadge = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s.includes('paid') && !s.includes('partial') && !s.includes('un'))
      return 'bg-green-100 text-green-700';
    if (s.includes('partial'))
      return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Sample Collections</h1>
          <Link to="/collections/new"><Button>+ New Collection</Button></Link>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <input type="text" placeholder="Search by name, ID, or mobile..." value={search}
            onChange={(e) => { setSearch(e.target.value); fetchCollections(); }}
            className="input-field sm:max-w-xs" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field sm:w-44">
            <option value="">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="partial">Partially Paid</option>
            <option value="unpaid">Unpaid</option>
          </select>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : collections.length === 0 ? (
          <div className="card text-center py-12">
            <p className="text-gray-400">No collections found.</p>
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-3 font-medium text-gray-500">ID</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Customer</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Mobile</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Date</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Total</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Paid</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Remaining</th>
                  <th className="text-center py-3 px-3 font-medium text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody>
                {collections.map((c: any) => (
                  <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-3 px-3 font-mono text-xs text-primary-600">{c.collection_id}</td>
                    <td className="py-3 px-3 font-medium">{c.customer_name}</td>
                    <td className="py-3 px-3">{c.customer_mobile}</td>
                    <td className="py-3 px-3">{c.collection_date}</td>
                    <td className="py-3 px-3 text-right">₹{c.total_amount}</td>
                    <td className="py-3 px-3 text-right">₹{c.paid_amount || 0}</td>
                    <td className="py-3 px-3 text-right">₹{c.remaining_amount || 0}</td>
                    <td className="py-3 px-3 text-center">
                      <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${statusBadge(c.payment_status)}`}>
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

export default CollectionsList;
