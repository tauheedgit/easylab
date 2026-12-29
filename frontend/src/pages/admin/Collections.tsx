import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../components/ui/Toast';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

interface Collection {
  id: number;
  collection_id: string;
  customer_name: string;
  customer_mobile: string;
  collector_name?: string;
  collection_date: string;
  collection_time: string;
  address?: string;
  property_name?: string;
  notes?: string;
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  payment_status: string;
  photo_url?: string;
  submitted_at: string;
  tests?: Array<{ test_name: string; test_price: number }>;
}

const Collections: React.FC = () => {
  const { showToast } = useToast();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [collectorFilter, setCollectorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [viewing, setViewing] = useState<Collection | null>(null);
  const [deleting, setDeleting] = useState<Collection | null>(null);
  const [addingPayment, setAddingPayment] = useState<Collection | null>(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Cash', reference: '' });
  const [saving, setSaving] = useState(false);

  const [editModal, setEditModal] = useState<Collection | null>(null);
  const [editForm, setEditForm] = useState<any>({});

  useEffect(() => {
    fetchCollections();
  }, [dateFilter, collectorFilter, statusFilter]);

  const fetchCollections = async () => {
    try {
      const params: any = {};
      if (dateFilter) { params.date = dateFilter; }
      if (collectorFilter) { params.collector = collectorFilter; }
      if (statusFilter) { params.status = statusFilter; }
      const res = await api.get('/collections', { params });
      let data = res.data.data || [];
      if (search) {
        data = data.filter((c: Collection) =>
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

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/collections/${deleting.id}`);
      showToast('Collection deleted');
      setDeleting(null);
      fetchCollections();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const handleAddPayment = async () => {
    if (!addingPayment) return;
    if (!payForm.amount || Number(payForm.amount) <= 0) {
      showToast('Enter a valid amount', 'error');
      return;
    }
    try {
      setSaving(true);
      await api.post('/payments', {
        collectionId: addingPayment.id,
        amount: Number(payForm.amount),
        method: payForm.method,
        reference: payForm.reference,
      });
      showToast('Payment recorded');
      setAddingPayment(null);
      setPayForm({ amount: '', method: 'Cash', reference: '' });
      fetchCollections();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Payment failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    if (!editModal) return;
    try {
      setSaving(true);
      await api.put(`/collections/${editModal.id}`, editForm);
      showToast('Collection updated');
      setEditModal(null);
      fetchCollections();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get('/collections/export.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `collections-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('CSV exported');
    } catch {
      showToast('Export failed', 'error');
    }
  };

  const statusBadge = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s.includes('paid') && !s.includes('partial') && !s.includes('un')) return 'bg-green-100 text-green-700';
    if (s.includes('partial')) return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Sample Collections</h1>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleExport}>Export CSV</Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <input type="text" placeholder="Search name, ID, mobile..." value={search}
          onChange={(e) => setSearch(e.target.value)} className="input-field sm:max-w-xs" />
        <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="input-field sm:w-40" />
        <input type="text" placeholder="Collector name..." value={collectorFilter}
          onChange={(e) => setCollectorFilter(e.target.value)} className="input-field sm:w-44" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-field sm:w-40">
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
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left py-3 px-3 font-medium text-gray-500">ID</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Customer</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Mobile</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Collector</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Place</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Date &amp; Time</th>
                <th className="text-center py-3 px-3 font-medium text-gray-500">Photo</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Total</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Paid</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Remaining</th>
                <th className="text-center py-3 px-3 font-medium text-gray-500">Status</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((c) => (
                <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-3 px-3 font-mono text-xs text-primary-600">{c.collection_id}</td>
                  <td className="py-3 px-3 font-medium">{c.customer_name}</td>
                  <td className="py-3 px-3">{c.customer_mobile}</td>
                  <td className="py-3 px-3">{c.collector_name || '—'}</td>
                  <td className="py-3 px-3 max-w-[180px]">
                    <span className="text-xs text-gray-600 line-clamp-1">{c.property_name || c.address || '—'}</span>
                  </td>
                  <td className="py-3 px-3">
                    <div>{c.collection_date || '—'}</div>
                    {c.collection_time && <div className="text-xs text-gray-400">{c.collection_time}</div>}
                  </td>
                  <td className="py-3 px-3 text-center">
                    {c.photo_url ? (
                      <a href={c.photo_url} target="_blank" rel="noreferrer">
                        <img src={c.photo_url} alt="" className="w-12 h-12 object-cover rounded-lg border cursor-pointer hover:ring-2 hover:ring-primary-500" />
                      </a>
                    ) : (
                      <span className="text-gray-300 text-xs">No photo</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right">₹{c.total_amount}</td>
                  <td className="py-3 px-3 text-right">₹{c.paid_amount || 0}</td>
                  <td className="py-3 px-3 text-right">₹{c.remaining_amount || 0}</td>
                  <td className="py-3 px-3 text-center">
                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${statusBadge(c.payment_status)}`}>
                      {c.payment_status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <button onClick={() => setViewing(c)} className="text-primary-600 text-sm font-medium mr-2 hover:text-primary-700">View</button>
                    <button onClick={() => { setEditModal(c); setEditForm({ ...c }); }} className="text-gray-600 text-sm font-medium mr-2 hover:text-gray-800">Edit</button>
                    <button onClick={() => { setAddingPayment(c); setPayForm({ amount: '', method: 'Cash', reference: '' }); }}
                      className="text-secondary-600 text-sm font-medium mr-2 hover:text-secondary-700">Pay</button>
                    <button onClick={() => setDeleting(c)} className="text-red-600 text-sm font-medium hover:text-red-700">Del</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {collections.length === 0 && <p className="text-center py-8 text-gray-400">No collections found.</p>}
        </div>
      )}

      {/* View Detail Modal */}
      <Modal open={!!viewing} onClose={() => setViewing(null)} title={`Collection ${viewing?.collection_id}`} size="lg">
        {viewing && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-gray-500">Customer:</span> <strong>{viewing.customer_name}</strong></div>
              <div><span className="text-gray-500">Mobile:</span> <strong>{viewing.customer_mobile}</strong></div>
              <div><span className="text-gray-500">Collector:</span> <strong>{viewing.collector_name || '—'}</strong></div>
              <div><span className="text-gray-500">Place:</span> <strong>{viewing.address || '—'}</strong></div>
              <div><span className="text-gray-500">Date:</span> <strong>{viewing.collection_date} {viewing.collection_time}</strong></div>
              <div><span className="text-gray-500">Total:</span> <strong>₹{viewing.total_amount}</strong></div>
              <div><span className="text-gray-500">Paid:</span> <strong>₹{viewing.paid_amount || 0}</strong></div>
              <div><span className="text-gray-500">Remaining:</span> <strong>₹{viewing.remaining_amount || 0}</strong></div>
              <div><span className="text-gray-500">Status:</span> <strong>{viewing.payment_status}</strong></div>
            </div>
            {viewing.tests && viewing.tests.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Tests</h4>
                <ul className="text-sm space-y-1">
                  {viewing.tests.map((t, i) => (
                    <li key={i} className="flex justify-between">
                      <span>{t.test_name}</span>
                      <span className="font-medium">₹{t.test_price}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {viewing.photo_url && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Collection Photo</h4>
                <a href={viewing.photo_url} target="_blank" rel="noreferrer">
                  <img src={viewing.photo_url} alt="Collection" className="rounded-lg max-h-64 object-contain border" />
                </a>
                <p className="text-xs text-gray-400 mt-1">Click photo to enlarge</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add Payment Modal */}
      <Modal open={!!addingPayment} onClose={() => setAddingPayment(null)} title="Add Payment"
        onConfirm={handleAddPayment} confirmText="Record Payment" loading={saving}>
        <p className="text-sm text-gray-500 mb-4">
          {addingPayment?.customer_name} — Total: ₹{addingPayment?.total_amount} | Remaining: ₹{addingPayment?.remaining_amount}
        </p>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount (₹)</label>
            <input type="number" min="1" className="input-field" value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
            <select className="input-field" value={payForm.method} onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}>
              <option>Cash</option>
              <option>UPI</option>
              <option>Bank Transfer</option>
              <option>Card</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reference / Transaction ID</label>
            <input className="input-field" value={payForm.reference}
              onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} />
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal open={!!editModal} onClose={() => setEditModal(null)} title="Edit Collection"
        onConfirm={handleEdit} confirmText="Save Changes" loading={saving} size="lg">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Customer Name</label>
              <input className="input-field" value={editForm.customer_name || ''}
                onChange={(e) => setEditForm({ ...editForm, customer_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mobile</label>
              <input className="input-field" value={editForm.customer_mobile || ''}
                onChange={(e) => setEditForm({ ...editForm, customer_mobile: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Collection Date</label>
              <input type="date" className="input-field" value={editForm.collection_date || ''}
                onChange={(e) => setEditForm({ ...editForm, collection_date: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Collection Time</label>
              <input type="time" className="input-field" value={editForm.collection_time || ''}
                onChange={(e) => setEditForm({ ...editForm, collection_time: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <input className="input-field" value={editForm.address || ''}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
              <input className="input-field" value={editForm.notes || ''}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} />
            </div>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete Collection"
        onConfirm={handleDelete} confirmText="Delete" confirmVariant="danger">
        <p className="text-gray-600">Delete collection <strong>{deleting?.collection_id}</strong> ({deleting?.customer_name})? This cannot be undone.</p>
      </Modal>
    </div>
  );
};

export default Collections;
