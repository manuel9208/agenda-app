import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
});

// Adjunta automáticamente el token guardado a cada petición
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('agenda_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Si el backend responde 401 (token inválido/expirado), cerramos sesión
// automáticamente y mandamos al usuario al login, en vez de dejarlo
// ver una pantalla llena de errores silenciosos.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('agenda_token');
      localStorage.removeItem('agenda_usuario');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;