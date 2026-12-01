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
  login: (email: string, password?: string) => Promise<{ success: boolean; requireOtp?: boolean; message?: string }>;
  register: (data: any) => Promise<{ success: boolean; message?: string }>;
  verifyOtp: (email: string, code: string, password?: string) => Promise<{ success: boolean; message?: string }>;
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
      const response = await authApi.getMe();
      set({ user: response.data, isAuthenticated: true, isInitialized: true });
    } catch (error) {
      localStorage.removeItem('squadup_token');
      set({ user: null, isAuthenticated: false, isInitialized: true });
    }
  },

  login: async (email: string, password?: string) => {
    set({ isLoading: true });
    
    try {
      const loginRes: any = await authApi.login({ email, password });
      
      if (loginRes.token) {
        localStorage.setItem('squadup_token', loginRes.token);
        const response: any = await authApi.getMe();
        const user = response.data || response;
        set({ user, isAuthenticated: true, isLoading: false });
        return { success: true, requireOtp: false, message: loginRes.message };
      }
      
      set({ isLoading: false });
      return { success: true, requireOtp: true, message: loginRes.message };
    } catch (error: any) {
      console.error('Login failed:', error);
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
      console.error('Registration failed:', error);
      set({ isLoading: false });
      const msg = error.response?.data?.message || 'Failed to create player profile';
      return { success: false, message: msg };
    }
  },

  verifyOtp: async (email: string, code: string, password?: string) => {
    set({ isLoading: true });
    
    try {
      const loginRes: any = await authApi.verifyOtp({ email, code, password });
      localStorage.setItem('squadup_token', loginRes.token);

      const response: any = await authApi.getMe();
      const user = response.data || response;
      
      set({ user, isAuthenticated: true, isLoading: false });
      return { success: true };
    } catch (error: any) {
      console.error('OTP verification failed:', error);
      localStorage.removeItem('squadup_token');
      set({ isLoading: false });
      const message = error.response?.data?.message || 'Invalid or expired verification code.';
      return { success: false, message };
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
