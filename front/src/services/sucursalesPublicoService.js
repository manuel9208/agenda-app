import api from './api';

// Endpoint público, sin sesión — usado en el Home del cliente
export async function obtenerSucursalesPublico() {
  const { data } = await api.get('/sucursales/publico');
  return data;
}