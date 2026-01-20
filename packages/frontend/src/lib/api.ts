import axios from 'axios';
import { useAuthStore } from '@/store/auth';

const API_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    return res.data.data;
  },
  me: async () => {
    const res = await api.get('/auth/me');
    return res.data.data;
  },
};

// Onboarding API
export const onboardingApi = {
  getInvite: async (token: string) => {
    const res = await api.get(`/onboarding/start/${token}`);
    return res.data.data;
  },
  complete: async (data: {
    token: string;
    password: string;
    homeAddress: string;
    homeLatitude: number;
    homeLongitude: number;
    electricityTariff: number;
    vehicleMake: string;
    vehicleModel: string;
    licensePlate?: string;
  }) => {
    const res = await api.post('/onboarding/complete', data);
    return res.data.data;
  },
  createInvite: async (data: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    vehicleMake?: string;
    vehicleModel?: string;
  }) => {
    const res = await api.post('/onboarding/invite', data);
    return res.data.data;
  },
  getStatus: async () => {
    const res = await api.get('/onboarding/status');
    return res.data.data;
  },
  deleteInvite: async (id: string) => {
    const res = await api.delete(`/onboarding/invite/${id}`);
    return res.data;
  },
  resendInvite: async (id: string) => {
    const res = await api.post(`/onboarding/resend/${id}`);
    return res.data.data;
  },
};

// Organization API
export const organizationApi = {
  getCurrent: async () => {
    const res = await api.get('/organizations/current');
    return res.data.data;
  },
  getDashboard: async () => {
    const res = await api.get('/organizations/current/dashboard');
    return res.data.data;
  },
  getUsers: async () => {
    const res = await api.get('/organizations/current/users');
    return res.data.data;
  },
};

export default api;
