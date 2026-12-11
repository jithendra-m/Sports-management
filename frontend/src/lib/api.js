import axios from 'axios';
import { API_URL } from './constants';

const TOKEN_KEY = 'sportshub_token';
const USER_KEY = 'sportshub_user';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  getUser: () => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setUser: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
};

const api = axios.create({ baseURL: API_URL, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Normalises every failure into a readable Error with `.details` and `.status`. */
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const payload = error.response?.data;
    let message = payload?.message || error.message || 'Something went wrong';

    if (payload?.details && typeof payload.details === 'object') {
      const firstDetail = Object.values(payload.details)[0];
      if (typeof firstDetail === 'string') message = firstDetail;
    }
    if (error.code === 'ERR_NETWORK') {
      message = 'Cannot reach the API server. Is the backend running on port 5000?';
    }

    if (status === 401 && tokenStore.get()) {
      tokenStore.clear();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login?expired=1');
      }
    }

    const normalized = new Error(message);
    normalized.status = status;
    normalized.details = payload?.details;
    return Promise.reject(normalized);
  }
);

export const apiGet = (url, params) => api.get(url, { params }).then((r) => r.data);
export const apiPost = (url, body) => api.post(url, body).then((r) => r.data);
export const apiPut = (url, body) => api.put(url, body).then((r) => r.data);
export const apiPatch = (url, body) => api.patch(url, body).then((r) => r.data);
export const apiDelete = (url) => api.delete(url).then((r) => r.data);

export default api;
