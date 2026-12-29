import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import api from '../utils/api';

interface User {
  id: number;
  name: string;
  email: string;
  mobile?: string;
  role: 'admin' | 'staff' | 'user';
  verified?: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  login: (email: string, password: string, remember?: boolean) => Promise<void>;
  signup: (data: { name: string; email: string; mobile: string; password: string }) => Promise<void>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>(null!);

// Read stored user immediately so ProtectedRoute can use it synchronously
function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('easylab_user') || sessionStorage.getItem('easylab_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getStoredToken(): string | null {
  return localStorage.getItem('easylab_token') || sessionStorage.getItem('easylab_token');
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Initialize from storage so first render already has the right values
  const [user, setUser] = useState<User | null>(getStoredUser());
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      const stored = getStoredToken();
      if (!stored) {
        setLoading(false);
        return;
      }
      setToken(stored);
      try {
        const res = await api.get('/auth/me');
        const me = res.data.data;
        setUser(me);
        localStorage.setItem('easylab_user', JSON.stringify(me));
      } catch {
        localStorage.removeItem('easylab_token');
        localStorage.removeItem('easylab_user');
        sessionStorage.removeItem('easylab_token');
        sessionStorage.removeItem('easylab_user');
        setUser(null);
        setToken(null);
      }
      setLoading(false);
    };
    fetchUser();
  }, []);

  const login = async (email: string, password: string, remember = false) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, user: loggedInUser } = res.data.data;
    localStorage.setItem('easylab_token', newToken);
    localStorage.setItem('easylab_user', JSON.stringify(loggedInUser));
    sessionStorage.removeItem('easylab_token');
    sessionStorage.removeItem('easylab_user');
    setToken(newToken);
    setUser(loggedInUser);
  };

  const signup = async (data: { name: string; email: string; mobile: string; password: string }) => {
    await api.post('/auth/signup', data);
  };

  const logout = () => {
    localStorage.removeItem('easylab_token');
    localStorage.removeItem('easylab_user');
    sessionStorage.removeItem('easylab_token');
    sessionStorage.removeItem('easylab_user');
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  };

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!token && !!user,
    isAdmin: user?.role === 'admin',
    isStaff: user?.role === 'staff' || user?.role === 'admin',
    login,
    signup,
    logout,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
