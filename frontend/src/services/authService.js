import { apiClient } from './apiClient.js';
export async function getMe() {
  try {
    return (await apiClient('/auth/me')).user;
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}
const post =
  (path) =>
  (body = {}) =>
    apiClient(`/auth/${path}`, { method: 'POST', body });
export const authActions = {
  register: post('register'),
  login: post('login'),
  google: post('google'),
  challenge: post('login/2fa'),
  logout: post('logout'),
  resend: post('email-verification'),
  verify: post('email-verification/confirmation'),
  requestReset: post('password-reset'),
  confirmReset: post('password-reset/confirmation'),
};
export const getMail = ({ page = 1, signal } = {}) =>
  apiClient(`/dev/mail?page=${page}&limit=20`, { signal });
