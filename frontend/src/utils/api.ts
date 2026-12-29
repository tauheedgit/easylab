import axios from 'axios';

// Use relative paths - Vite proxy forwards /api and /uploads to backend
const API_BASE = '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('easylab_token') || sessionStorage.getItem('easylab_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor - clear token on 401, but DON'T auto-redirect
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('easylab_token');
      localStorage.removeItem('easylab_user');
      sessionStorage.removeItem('easylab_token');
      sessionStorage.removeItem('easylab_user');
    }
    return Promise.reject(error);
  }
);

export default api;

// Helper to get full URL for images/served files
export function getFullUrl(path: string): string {
  if (!path || path.startsWith('http')) return path;
  // For dev: Vite proxy handles /uploads
  return path;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  errors?: string[];
  data?: T;
}
