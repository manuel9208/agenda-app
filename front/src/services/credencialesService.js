import api from './api';

export async function listarCredenciales(proveedor) {
  const { data } = await api.get(`/credenciales/${proveedor}`);
  return data.credenciales;
}

export async function guardarCredenciales(proveedor, datos) {
  const { data } = await api.put(`/credenciales/${proveedor}`, datos);
  return data;
}

export async function eliminarCredencial(proveedor, clave) {
  const { data } = await api.delete(`/credenciales/${proveedor}/${clave}`);
  return data;
}