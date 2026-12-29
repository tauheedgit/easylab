import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../components/ui/Toast';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

interface Staff {
  id: number;
  name: string;
  mobile: string;
  email: string;
  employee_id: string;
  active: boolean;
}

const Staff: React.FC = () => {
  const { showToast } = useToast();
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);
  const [deleting, setDeleting] = useState<Staff | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({ name: '', mobile: '', email: '', employee_id: '', active: true });

  useEffect(() => { fetchStaff(); }, []);

  const fetchStaff = async () => {
    try {
      const res = await api.get('/staff');
      setStaff(res.data.data || []);
    } catch {
      setStaff([]);
    }
    setLoading(false);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', mobile: '', email: '', employee_id: '', active: true });
    setModalOpen(true);
  };

  const openEdit = (s: Staff) => {
    setEditing(s);
    setForm({ name: s.name, mobile: s.mobile || '', email: s.email || '', employee_id: s.employee_id || '', active: s.active });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name) {
      showToast('Name is required', 'error');
      return;
    }
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/staff/${editing.id}`, form);
        showToast('Staff updated');
      } else {
        await api.post('/staff', form);
        showToast('Staff added');
      }
      setModalOpen(false);
      fetchStaff();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await api.delete(`/staff/${deleting.id}`);
      showToast('Staff removed');
      setDeleting(null);
      fetchStaff();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const filtered = staff.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.mobile?.includes(search) ||
    s.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
        <Button onClick={openAdd}>+ Add Staff</Button>
      </div>

      <input type="text" placeholder="Search staff..." value={search} onChange={(e) => setSearch(e.target.value)}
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
                <th className="text-left py-3 px-3 font-medium text-gray-500">Mobile</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Email</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Emp ID</th>
                <th className="text-center py-3 px-3 font-medium text-gray-500">Status</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-3 px-3 font-medium">{s.name}</td>
                  <td className="py-3 px-3">{s.mobile || '—'}</td>
                  <td className="py-3 px-3">{s.email || '—'}</td>
                  <td className="py-3 px-3">{s.employee_id || '—'}</td>
                  <td className="py-3 px-3 text-center">
                    <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${s.active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {s.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <button onClick={() => openEdit(s)} className="text-primary-600 hover:text-primary-700 text-sm font-medium mr-3">Edit</button>
                    <button onClick={() => setDeleting(s)} className="text-red-600 hover:text-red-700 text-sm font-medium">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="text-center py-8 text-gray-400">No staff found.</p>}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Staff' : 'Add Staff'}
        onConfirm={handleSave} confirmText={editing ? 'Update' : 'Add'} loading={saving}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
            <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
            <input className="input-field" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee ID</label>
            <input className="input-field" value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-gray-300" />
            Active
          </label>
        </div>
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Remove Staff"
        onConfirm={handleDelete} confirmText="Remove" confirmVariant="danger">
        <p className="text-gray-600">Remove <strong>{deleting?.name}</strong> from the staff list?</p>
      </Modal>
    </div>
  );
};

export default Staff;
