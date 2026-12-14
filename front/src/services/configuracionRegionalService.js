import api from './api';

// Admin/gerente con permiso 'configuracion'. Gerente solo recibe su sucursal.
export async function obtenerConfiguracionRegional() {
  const { data } = await api.get('/configuracion-regional');
  return data;
}

// Solo admin (y adminglobal).
export async function guardarZonaEmpresa(zona_horaria) {
  const { data } = await api.put('/configuracion-regional/empresa', { zona_horaria });
  return data;
}

export async function guardarZonaSucursal(sucursalId, zona_horaria) {
  const { data } = await api.put(`/configuracion-regional/sucursal/${sucursalId}`, { zona_horaria });
  return data;
}

// Pública: la usa el modal del cliente para armar los horarios disponibles.
export async function obtenerContextoAgendaPublico(sucursalId) {
  const { data } = await api.get(`/configuracion-regional/publico/${sucursalId}`);
  return data.configuracion;
}