import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../components/ui/Toast';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

interface Test {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  active: boolean;
}

const Tests: React.FC = () => {
  const { showToast } = useToast();
  const [tests, setTests] = useState<Test[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Test | null>(null);
  const [deleting, setDeleting] = useState<Test | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({ name: '', description: '', price: '', category: '', active: true });

  useEffect(() => {
    fetchTests();
  }, []);

  const fetchTests = async () => {
    try {
      const res = await api.get('/tests');
      setTests(res.data.data || []);
    } catch {
      setTests([]);
    }
    setLoading(false);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', description: '', price: '', category: '', active: true });
    setModalOpen(true);
  };

  const openEdit = (t: Test) => {
    setEditing(t);
    setForm({ name: t.name, description: t.description || '', price: String(t.price), category: t.category || '', active: t.active });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name || !form.price) {
      showToast('Name and price are required', 'error');
      return;
    }
    try {
      setSaving(true);
      const payload = {
        name: form.name,
        description: form.description,
        price: Number(form.price),
        category: form.category,
        active: form.active,
      };
      if (editing) {
        await api.put(`/tests/${editing.id}`, payload);
        showToast('Test updated successfully');
      } else {
        await api.post('/tests', payload);
        showToast('Test added successfully');
      }
      setModalOpen(false);
      fetchTests();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/tests/${deleting.id}`);
      showToast('Test deleted');
      setDeleting(null);
      fetchTests();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const filtered = tests.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()) || t.category?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Test Management</h1>
        <Button onClick={openAdd}>+ Add Test</Button>
      </div>

      <input type="text" placeholder="Search tests..." value={search} onChange={(e) => setSearch(e.target.value)}
        className="input-field mb-4 sm:max-w-xs" />

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left py-3 px-3 font-medium text-gray-500">Name</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Category</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Price</th>
                <th className="text-center py-3 px-3 font-medium text-gray-500">Status</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-3 px-3">
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-gray-400">{t.description?.slice(0, 60)}{t.description?.length > 60 ? '...' : ''}</p>
                  </td>
                  <td className="py-3 px-3">{t.category || '—'}</td>
                  <td className="py-3 px-3 text-right font-medium">₹{t.price}</td>
                  <td className="py-3 px-3 text-center">
                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${t.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {t.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button onClick={() => openEdit(t)} className="text-primary-600 hover:text-primary-700 text-sm font-medium mr-3">Edit</button>
                    <button onClick={() => setDeleting(t)} className="text-red-600 hover:text-red-700 text-sm font-medium">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="text-center py-8 text-gray-400">No tests found.</p>}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Test' : 'Add New Test'}
        onConfirm={handleSave} confirmText={editing ? 'Update' : 'Add Test'} loading={saving} size="lg">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Test Name *</label>
            <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea className="input-field" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Price (₹) *</label>
              <input type="number" min="0" className="input-field" value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <input className="input-field" placeholder="e.g. Blood, Urine" value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-gray-300" />
            Active
          </label>
        </div>
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Delete Test"
        onConfirm={handleDelete} confirmText="Delete" confirmVariant="danger">
        <p className="text-gray-600">Are you sure you want to delete <strong>{deleting?.name}</strong>? This cannot be undone.</p>
      </Modal>
    </div>
  );
};

export default Tests;
