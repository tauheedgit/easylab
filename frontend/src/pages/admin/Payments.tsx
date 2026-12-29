import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../components/ui/Toast';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

const Payments: React.FC = () => {
  const { showToast } = useToast();
  const [payments, setPayments] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCollection, setSelectedCollection] = useState<any>(null);
  const [payForm, setPayForm] = useState({ amount: '', method: 'Cash', reference: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [payRes, colRes] = await Promise.all([
        api.get('/payments'),
        api.get('/collections'),
      ]);
      let payData = payRes.data.data || [];
      let colData = colRes.data.data || [];

      if (search) {
        const s = search.toLowerCase();
        colData = colData.filter((c: any) =>
          c.customer_name?.toLowerCase().includes(s) ||
          c.collection_id?.toLowerCase().includes(s) ||
          c.customer_mobile?.includes(s)
        );
      }
      if (methodFilter) {
        payData = payData.filter((p: any) => p.method?.toLowerCase() === methodFilter.toLowerCase());
      }

      setPayments(payData);
      setCollections(colData);
    } catch {
      setPayments([]);
      setCollections([]);
    }
    setLoading(false);
  };

  const openPayment = (c: any) => {
    setSelectedCollection(c);
    setPayForm({ amount: '', method: 'Cash', reference: '' });
    setModalOpen(true);
  };

  const handleAddPayment = async () => {
    if (!selectedCollection || !payForm.amount) return;
    try {
      setSaving(true);
      await api.post('/payments', {
        collectionId: selectedCollection.id,
        amount: Number(payForm.amount),
        method: payForm.method,
        reference: payForm.reference,
      });
      showToast('Payment recorded successfully');
      setModalOpen(false);
      fetchData();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Payment failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Payment Management</h1>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <input type="text" placeholder="Search customer, ID, mobile..." value={search}
          onChange={(e) => { setSearch(e.target.value); }} className="input-field sm:max-w-xs" />
        <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="input-field sm:w-44">
          <option value="">All Methods</option>
          <option>Cash</option>
          <option>UPI</option>
          <option>Bank Transfer</option>
          <option>Card</option>
          <option>Other</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : (
        <>
          <div className="card overflow-x-auto mb-8">
            <h3 className="text-sm font-semibold text-gray-500 px-4 pt-4">Collections with Payment Status</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Collection ID</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Customer</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Total</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Paid</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Remaining</th>
                  <th className="text-center py-3 px-3 font-medium text-gray-500">Status</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Action</th>
                </tr>
              </thead>
              <tbody>
                {collections.map((c: any) => {
                  const status = c.payment_status || 'Unpaid';
                  const sColor = status === 'Paid' ? 'bg-green-100 text-green-700' : status === 'Partially Paid' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700';
                  return (
                    <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="py-3 px-3 font-mono text-xs text-primary-600">{c.collection_id}</td>
                      <td className="py-3 px-3 font-medium">{c.customer_name}</td>
                      <td className="py-3 px-3 text-right">₹{c.total_amount}</td>
                      <td className="py-3 px-3 text-right">₹{c.paid_amount || 0}</td>
                      <td className="py-3 px-3 text-right font-medium">₹{c.remaining_amount || 0}</td>
                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${sColor}`}>{status}</span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button onClick={() => openPayment(c)} className="text-secondary-600 text-sm font-medium hover:text-secondary-700">
                          + Add Payment
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {collections.length === 0 && <p className="text-center py-8 text-gray-400">No collections found.</p>}
          </div>

          <div className="card overflow-x-auto">
            <h3 className="text-sm font-semibold text-gray-500 px-4 pt-4">Payment Transactions</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Collection</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Method</th>
                  <th className="text-right py-3 px-3 font-medium text-gray-500">Amount</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Reference</th>
                  <th className="text-left py-3 px-3 font-medium text-gray-500">Date</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p: any) => (
                  <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="py-3 px-3 font-mono text-xs text-primary-600">{p.collection?.collection_id || p.collection_id}</td>
                    <td className="py-3 px-3">{p.method}</td>
                    <td className="py-3 px-3 text-right font-medium">₹{p.amount}</td>
                    <td className="py-3 px-3 text-gray-500">{p.reference || '—'}</td>
                    <td className="py-3 px-3 text-gray-500">{p.paid_at ? new Date(p.paid_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {payments.length === 0 && <p className="text-center py-8 text-gray-400">No payments recorded yet.</p>}
          </div>
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`Payment: ${selectedCollection?.customer_name}`}
        onConfirm={handleAddPayment} confirmText="Record Payment" loading={saving}>
        <div className="space-y-4">
          <div className="text-sm text-gray-500">
            Collection {selectedCollection?.collection_id} | Total: ₹{selectedCollection?.total_amount} | Remaining: ₹{selectedCollection?.remaining_amount}
          </div>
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
    </div>
  );
};

export default Payments;
