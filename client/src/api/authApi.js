import { api, getErrorMessage } from './client';

async function request(call) {
  try {
    const { data } = await call();
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export function signup(payload) {
  return request(() => api.post('/auth/signup', payload)).then((data) => data.data);
}

export function login(payload) {
  return request(() => api.post('/auth/login', payload)).then((data) => data.data);
}

export function logout() {
  return request(() => api.post('/auth/logout'));
}

export function fetchMe() {
  return request(() => api.get('/auth/me')).then((data) => data.data);
}

export function updateProfile(payload) {
  return request(() => api.put('/auth/me', payload)).then((data) => data.data);
}

export function forgotPassword(email) {
  return request(() => api.post('/auth/forgot-password', { email }));
}

export function resetPassword(payload) {
  return request(() => api.post('/auth/reset-password', payload));
}
