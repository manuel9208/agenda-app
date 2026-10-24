import api from './api';

export async function obtenerPerfilCliente() {
  const { data } = await api.get('/clientes/perfil');
  return data.cliente;
}

export async function actualizarPerfilCliente({ nombre, correo }) {
  const { data } = await api.put('/clientes/perfil', { nombre, correo });
  return data.cliente;
}

export async function cambiarPasswordCliente(passwordActual, passwordNueva) {
  const { data } = await api.put('/clientes/password', { passwordActual, passwordNueva });
  return data;
}