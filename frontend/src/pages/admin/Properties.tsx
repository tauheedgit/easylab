import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../components/ui/Toast';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

interface Property {
  id: number;
  name: string;
  address: string;
  active: number | boolean;
}

const Properties: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [deleting, setDeleting] = useState<Property | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', active: true });

  useEffect(() => { fetchProperties(); }, []);

  const fetchProperties = async () => {
    try {
      const res = await api.get('/properties');
      setItems(res.data.data || []);
    } catch {
      setItems([]);
    }
    setLoading(false);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', address: '', active: true });
    setModalOpen(true);
  };

  const openEdit = (p: Property) => {
    setEditing(p);
    setForm({ name: p.name, address: p.address || '', active: p.active === 1 || p.active === true });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      showToast('Name is required', 'error');
      return;
    }
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/properties/${editing.id}`, form);
        showToast('Property updated');
      } else {
        await api.post('/properties', form);
        showToast('Property added');
      }
      setModalOpen(false);
      fetchProperties();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/properties/${deleting.id}`);
      showToast('Property deactivated');
      setDeleting(null);
      fetchProperties();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const filtered = items.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()) || p.address?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Properties / Places</h1>
        <Button onClick={openAdd}>+ Add Property</Button>
      </div>

      <input type="text" placeholder="Search properties..." value={search}
        onChange={(e) => setSearch(e.target.value)} className="input-field mb-4 sm:max-w-xs" />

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
                <th className="text-left py-3 px-3 font-medium text-gray-500">Address</th>
                <th className="text-center py-3 px-3 font-medium text-gray-500">Status</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-3 px-3 font-medium">{p.name}</td>
                  <td className="py-3 px-3 text-gray-600">{p.address || '—'}</td>
                  <td className="py-3 px-3 text-center">
                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${p.active === 1 || p.active === true ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {p.active === 1 || p.active === true ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button onClick={() => openEdit(p)} className="text-primary-600 text-sm font-medium mr-3">Edit</button>
                    <button onClick={() => setDeleting(p)} className="text-red-600 text-sm font-medium">Deactivate</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="text-center py-8 text-gray-400">No properties found.</p>}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Property' : 'Add Property'}
        onConfirm={handleSave} confirmText={editing ? 'Update' : 'Add'} loading={saving}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input className="input-field" placeholder="e.g. Home, Hospital, Office" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <input className="input-field" placeholder="e.g. 123 Main Road, New Delhi" value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-gray-300" />
            Active
          </label>
        </div>
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Deactivate Property"
        onConfirm={handleDelete} confirmText="Deactivate" confirmVariant="danger">
        <p className="text-gray-600">Deactivate <strong>{deleting?.name}</strong>? It will no longer appear in the collection form.</p>
      </Modal>
    </div>
  );
};

export default Properties;
