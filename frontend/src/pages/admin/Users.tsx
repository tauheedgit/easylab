import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../components/ui/Toast';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

interface User {
  id: number;
  name: string;
  email: string;
  mobile?: string;
  role: string;
  verified?: boolean;
  created_at?: string;
}

const Users: React.FC = () => {
  const { showToast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState<User | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [userDetail, setUserDetail] = useState<any>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      let data = res.data.data || [];
      if (search) {
        const s = search.toLowerCase();
        data = data.filter((u: User) =>
          u.name?.toLowerCase().includes(s) ||
          u.email?.toLowerCase().includes(s) ||
          u.mobile?.includes(search)
        );
      }
      setUsers(data);
    } catch {
      setUsers([]);
    }
    setLoading(false);
  };

  const viewUser = async (u: User) => {
    setViewing(u);
    setDetailLoading(true);
    setUserDetail(null);
    try {
      const res = await api.get(`/users/${u.id}`);
      setUserDetail(res.data.data);
    } catch {
      setUserDetail(u);
    }
    setDetailLoading(false);
  };

  const handleRoleChange = async (userId: number, role: string) => {
    try {
      await api.put(`/users/${userId}/role`, { role });
      showToast('Role updated');
      fetchUsers();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Update failed', 'error');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <span className="text-sm text-gray-500">{users.length} users</span>
      </div>

      <input type="text" placeholder="Search by name, email, or mobile..." value={search}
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
                <th className="text-left py-3 px-3 font-medium text-gray-500">Email</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Mobile</th>
                <th className="text-center py-3 px-3 font-medium text-gray-500">Role</th>
                <th className="text-center py-3 px-3 font-medium text-gray-500">Verified</th>
                <th className="text-left py-3 px-3 font-medium text-gray-500">Joined</th>
                <th className="text-right py-3 px-3 font-medium text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-3 px-3 font-medium">{u.name}</td>
                  <td className="py-3 px-3">{u.email}</td>
                  <td className="py-3 px-3">{u.mobile || '—'}</td>
                  <td className="py-3 px-3 text-center">
                    <select value={u.role} onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className={`text-xs font-medium rounded-full px-2 py-1 border-0 cursor-pointer ${
                        u.role === 'admin' ? 'bg-purple-100 text-purple-700' :
                        u.role === 'staff' ? 'bg-teal-100 text-teal-700' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                      <option value="user">User</option>
                      <option value="staff">Staff</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs ${u.verified ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      {u.verified ? 'Yes' : 'No'}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-gray-500">{u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}</td>
                  <td className="py-3 px-3 text-right">
                    <button onClick={() => viewUser(u)} className="text-primary-600 text-sm font-medium hover:text-primary-700">View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && <p className="text-center py-8 text-gray-400">No users found.</p>}
        </div>
      )}

      {/* User Detail Modal */}
      <Modal open={!!viewing} onClose={() => { setViewing(null); setUserDetail(null); }}
        title={`User: ${viewing?.name}`} size="lg">
        {detailLoading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-4 border-primary-600 border-t-transparent" />
          </div>
        ) : userDetail ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-gray-500">Name:</span> <strong>{userDetail.name}</strong></div>
              <div><span className="text-gray-500">Email:</span> <strong>{userDetail.email}</strong></div>
              <div><span className="text-gray-500">Mobile:</span> <strong>{userDetail.mobile || '—'}</strong></div>
              <div><span className="text-gray-500">Role:</span> <strong>{userDetail.role}</strong></div>
            </div>
            {userDetail.collections && userDetail.collections.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Collection History</h4>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {userDetail.collections.map((c: any, i: number) => (
                    <div key={i} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                      <span>{c.collection_id} — {c.collection_date}</span>
                      <span className="font-medium">₹{c.total_amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {userDetail.payments && userDetail.payments.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Payment History</h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {userDetail.payments.map((p: any, i: number) => (
                    <div key={i} className="flex justify-between text-sm p-2 bg-gray-50 rounded">
                      <span>{p.method} — {new Date(p.paid_at || p.created_at).toLocaleDateString()}</span>
                      <span className="font-medium">₹{p.amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-gray-400 text-sm">No additional details.</p>
        )}
      </Modal>
    </div>
  );
};

export default Users;
