import { create } from 'zustand';
import { authApi } from '../services/api';

interface AuthUser {
  id: string;
  email: string;
  name: string;
  photo?: string;
  role: string;
  city?: string;
  position?: string;
  jerseyNumber?: number;
  phone?: string;
}

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  checkAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  register: (data: any) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  setUser: (user: AuthUser) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,

  checkAuth: async () => {
    const token = localStorage.getItem('squadup_token');
    if (!token) {
      set({ isAuthenticated: false, isInitialized: true });
      return;
    }
    try {
      const response: any = await authApi.getMe();
      set({ user: response.data || response, isAuthenticated: true, isInitialized: true });
    } catch (error: any) {
      const status = error?.response?.status;
      // Only drop the token when the server says it is invalid, not on network errors
      if (status === 401 || status === 403) {
        localStorage.removeItem('squadup_token');
      }
      set({ user: null, isAuthenticated: false, isInitialized: true });
    }
  },

  login: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      const loginRes: any = await authApi.login({ email, password });
      if (!loginRes.token) {
        set({ isLoading: false });
        return { success: false, message: 'Login failed. Please try again.' };
      }
      localStorage.setItem('squadup_token', loginRes.token);
      const response: any = await authApi.getMe();
      const user = response.data || response;
      set({ user, isAuthenticated: true, isLoading: false });
      return { success: true, message: loginRes.message };
    } catch (error: any) {
      localStorage.removeItem('squadup_token');
      set({ isLoading: false });
      const message = error.response?.data?.message || 'Login failed. Please check your credentials.';
      return { success: false, message };
    }
  },

  register: async (data: any) => {
    set({ isLoading: true });
    try {
      const regRes: any = await authApi.register(data);
      if (regRes.token) {
        localStorage.setItem('squadup_token', regRes.token);
        const response: any = await authApi.getMe();
        const user = response.data || response;
        set({ user, isAuthenticated: true, isLoading: false });
        return { success: true, message: regRes.message || 'Account created successfully!' };
      }
      set({ isLoading: false });
      return { success: true };
    } catch (error: any) {
      set({ isLoading: false });
      const msg = error.response?.data?.message || 'Failed to create player profile';
      return { success: false, message: msg };
    }
  },

  logout: () => {
    localStorage.removeItem('squadup_token');
    set({ user: null, isAuthenticated: false });
  },

  setUser: (user) => {
    set({ user, isAuthenticated: true });
  },
}));