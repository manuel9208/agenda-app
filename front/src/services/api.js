import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL
});

// Adjunta automáticamente el token guardado y el slug de la empresa
// (multi-tenant) a cada petición.
// - El token identifica AL USUARIO (si hay sesión).
// - El header X-Empresa-Slug identifica A LA EMPRESA/NEGOCIO. Se manda
//   SIEMPRE, incluso si ya hay token: en rutas protegidas el backend
//   prioriza el empresa_id que ya viene dentro del JWT (resolveTenant.js),
//   así que este header no hace daño ahí; pero en rutas PÚBLICAS (Home,
//   login, registro, catálogo público) es INDISPENSABLE, porque todavía
//   no existe ningún token del cual leer el empresa_id.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('agenda_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const empresaSlug = import.meta.env.VITE_EMPRESA_SLUG;
  if (empresaSlug) {
    config.headers['X-Empresa-Slug'] = empresaSlug;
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