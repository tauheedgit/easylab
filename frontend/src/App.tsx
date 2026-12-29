import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import CollectionForm from './pages/CollectionForm';
import CollectionsList from './pages/CollectionsList';

import AdminLayout from './components/layout/AdminLayout';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminTests from './pages/admin/Tests';
import AdminStaff from './pages/admin/Staff';
import AdminCollections from './pages/admin/Collections';
import AdminUsers from './pages/admin/Users';
import AdminPayments from './pages/admin/Payments';
import AdminReports from './pages/admin/Reports';
import AdminProperties from './pages/admin/Properties';

const ProtectedRoute: React.FC<{ children: React.ReactNode; adminOnly?: boolean; staffAllowed?: boolean }> = ({ children, adminOnly, staffAllowed }) => {
  const { isAuthenticated, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-10 w-10 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/dashboard" replace />;
  if (staffAllowed && isAdmin) return <Navigate to="/admin" replace />;

  return <>{children}</>;
};

const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/collections" element={<ProtectedRoute><CollectionsList /></ProtectedRoute>} />
      <Route path="/collections/new" element={<ProtectedRoute><CollectionForm /></ProtectedRoute>} />

      <Route path="/admin" element={<ProtectedRoute adminOnly><AdminLayout><AdminDashboard /></AdminLayout></ProtectedRoute>} />
      <Route path="/admin/tests" element={<ProtectedRoute adminOnly><AdminLayout><AdminTests /></AdminLayout></ProtectedRoute>} />
      <Route path="/admin/staff" element={<ProtectedRoute adminOnly><AdminLayout><AdminStaff /></AdminLayout></ProtectedRoute>} />
      <Route path="/admin/collections" element={<ProtectedRoute adminOnly><AdminLayout><AdminCollections /></AdminLayout></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute adminOnly><AdminLayout><AdminUsers /></AdminLayout></ProtectedRoute>} />
      <Route path="/admin/payments" element={<ProtectedRoute adminOnly><AdminLayout><AdminPayments /></AdminLayout></ProtectedRoute>} />
      <Route path="/admin/reports" element={<ProtectedRoute adminOnly><AdminLayout><AdminReports /></AdminLayout></ProtectedRoute>} />
      <Route path="/admin/properties" element={<ProtectedRoute adminOnly><AdminLayout><AdminProperties /></AdminLayout></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default App;
