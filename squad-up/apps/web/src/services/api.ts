import axios from 'axios';

const API_URL = (import.meta as any).env.VITE_API_URL || `http://${window.location.hostname}:3001/api`;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('squadup_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const url = error.config?.url || '';
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/verify-otp');
    
    if (error.response?.status === 401 && !isAuthEndpoint) {
      localStorage.removeItem('squadup_token');
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const authApi = {
  login: (data: any) => api.post('/auth/login', data),
  register: (data: any) => api.post('/auth/register', data),
  verifyOtp: (data: any) => api.post('/auth/verify-otp', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data: any) => api.put('/auth/me', data),
};

// Analytics
export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getTopScorers: (limit?: number) => api.get(`/analytics/top-scorers${limit ? `?limit=${limit}` : ''}`),
};

// Clubs & Communities
export const clubsApi = {
  getAll: (params?: any) => {
    const query = new URLSearchParams(params || {}).toString();
    return api.get(`/clubs${query ? `?${query}` : ''}`);
  },
  getById: (id: string) => api.get(`/clubs/${id}`),
  create: (data: any) => api.post('/clubs', data),
  update: (id: string, data: any) => api.put(`/clubs/${id}`, data),
  delete: (id: string) => api.delete(`/clubs/${id}`),
  join: (id: string) => api.post(`/clubs/${id}/join`, {}),
  leave: (id: string) => api.post(`/clubs/${id}/leave`, {}),
  getMembers: (id: string, page = 1, limit = 50) => api.get(`/clubs/${id}/members?page=${page}&limit=${limit}`),
  getClubChat: (id: string) => api.get(`/clubs/${id}/chat`),
};

export const communitiesApi = clubsApi;

// Tournaments
export const tournamentsApi = {
  getAll: (params?: any) => {
    const query = new URLSearchParams(params || {}).toString();
    return api.get(`/tournaments${query ? `?${query}` : ''}`);
  },
  getById: (id: string) => api.get(`/tournaments/${id}`),
  create: (data: any) => api.post('/tournaments', data),
  update: (id: string, data: any) => api.put(`/tournaments/${id}`, data),
  updateStatus: (id: string, status: string) => api.patch(`/tournaments/${id}/status`, { status }),
  delete: (id: string) => api.delete(`/tournaments/${id}`),
  registerTeam: (id: string, teamId: string, receipt?: string) => api.post(`/tournaments/${id}/register`, { teamId, receipt }),
  confirmRegistration: (id: string, teamId: string) => api.patch(`/tournaments/${id}/registrations/${teamId}/confirm`),
  rejectRegistration: (id: string, teamId: string) => api.patch(`/tournaments/${id}/registrations/${teamId}/reject`),
  getPendingRegistrations: (tournamentId?: string) => api.get(`/tournaments/registrations/pending${tournamentId ? `?tournamentId=${tournamentId}` : ''}`),
  getStandings: (id: string) => api.get(`/tournaments/${id}/standings`),
};

// Teams
export const teamsApi = {
  getAll: () => api.get('/teams'),
  getById: (id: string) => api.get(`/teams/${id}`),
  create: (data: any) => api.post('/teams', data),
  update: (id: string, data: any) => api.put(`/teams/${id}`, data),
  delete: (id: string) => api.delete(`/teams/${id}`),
  addPlayer: (id: string, data: any) => api.post(`/teams/${id}/players`, data),
  removePlayer: (id: string, playerId: string) => api.delete(`/teams/${id}/players/${playerId}`),
  approveRegistration: (regId: string) => api.patch(`/teams/registrations/${regId}/approve`),
  rejectRegistration: (regId: string) => api.patch(`/teams/registrations/${regId}/reject`),
};

// Players
export const playersApi = {
  getAll: (page = 1, limit = 100, search?: string, position?: string, role?: string) => {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...(search ? { search } : {}),
      ...(position && position !== 'ALL' ? { position } : {}),
      ...(role && role !== 'ALL' ? { role } : {}),
    }).toString();
    return api.get(`/players?${params}`);
  },
  getById: (id: string) => api.get(`/players/${id}`),
  getStats: (id: string) => api.get(`/players/${id}/stats`),
  toggleVerify: (id: string) => api.patch(`/players/${id}/toggle-verify`, {}),
  adminUpdate: (id: string, data: any) => api.patch(`/players/${id}/admin-update`, data),
};

// Matches
export const matchesApi = {
  getAll: (tournamentId?: string) => api.get(`/matches${tournamentId ? `?tournamentId=${tournamentId}` : ''}`),
  getById: (id: string) => api.get(`/matches/${id}`),
  updateStatus: (id: string, status: string, potmId?: string) => api.put(`/matches/${id}/status`, { status, potmTeamPlayerId: potmId }),
  addEvent: (id: string, data: any) => api.post(`/matches/${id}/events`, data),
};

// Fixtures
export const fixturesApi = {
  getAll: (tournamentId: string) => api.get(`/fixtures?tournamentId=${tournamentId}`),
  generate: (data: any) => api.post('/fixtures/generate', data),
};

// Venues
export const venuesApi = {
  getAll: () => api.get('/venues'),
  create: (data: any) => api.post('/venues', data),
  update: (id: string, data: any) => api.put(`/venues/${id}`, data),
  delete: (id: string) => api.delete(`/venues/${id}`),
};

// Payments
export const paymentsApi = {
  getAll: (filters?: any) => {
    const params = new URLSearchParams(filters || {}).toString();
    return api.get(`/payments${params ? `?${params}` : ''}`);
  },
  getMy: () => api.get('/payments/my'),
  create: (data: any) => api.post('/payments', data),
  uploadReceipt: (id: string, receipt: string) => api.patch(`/payments/${id}/receipt`, { receipt }),
  approve: (id: string) => api.patch(`/payments/${id}/approve`),
  reject: (id: string) => api.patch(`/payments/${id}/reject`),
  refund: (id: string) => api.patch(`/payments/${id}/refund`),
  getTournamentSummary: (id: string) => api.get(`/payments/tournament/${id}/summary`),
};

// Referees
export const refereesApi = {
  getAll: () => api.get('/referees'),
  create: (data: any) => api.post('/referees', data),
  delete: (id: string) => api.delete(`/referees/${id}`),
};

// Quick Matches (Isolated for User Profile)
export const quickMatchesApi = {
  getAll: (page = 1, limit = 20, status?: string) => {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
      ...(status ? { status } : {}),
    }).toString();
    return api.get(`/quick-matches?${params}`);
  },
  getById: (id: string) => api.get(`/quick-matches/${id}`),
  getStats: () => api.get('/quick-matches/stats/me'),
  create: (data: any) => api.post('/quick-matches', data),
  update: (id: string, data: any) => api.put(`/quick-matches/${id}`, data),
  addEvent: (id: string, data: any) => api.post(`/quick-matches/${id}/events`, data),
  removeEvent: (id: string, eventId: string) => api.delete(`/quick-matches/${id}/events/${eventId}`),
  delete: (id: string) => api.delete(`/quick-matches/${id}`),
};

// Direct In-App Chat & Messaging
export const chatApi = {
  getOrCreateDirect: (targetUserId: string) => api.post(`/chat/conversations/direct/${targetUserId}`, {}),
  getConversations: () => api.get('/chat/conversations'),
  getConversation: (id: string, page = 1, limit = 50) => api.get(`/chat/conversations/${id}?page=${page}&limit=${limit}`),
  sendMessage: (id: string, data: { content: string; type?: string; metadata?: string }) => api.post(`/chat/conversations/${id}/messages`, data),
  editMessage: (messageId: string, data: { content: string }) => api.patch(`/chat/messages/${messageId}`, data),
  deleteMessage: (messageId: string) => api.delete(`/chat/messages/${messageId}`),
  deleteConversation: (id: string) => api.delete(`/chat/conversations/${id}`),
  leaveGroupChat: (id: string) => api.post(`/chat/conversations/${id}/leave`, {}),
  markAsRead: (id: string) => api.patch(`/chat/conversations/${id}/read`, {}),
  getUnreadCount: () => api.get('/chat/unread-count'),
};

export default api;

