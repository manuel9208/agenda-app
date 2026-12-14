import api from './api';

export async function obtenerMisCitas(desde, hasta) {
  const params = {};
  if (desde) params.desde = desde;
  if (hasta) params.hasta = hasta;
  const { data } = await api.get('/citas/mias', { params });
  return data.citas;
}

export async function obtenerCitasPorSucursal(sucursal_id, filtros = {}) {
  const params = {};
  if (filtros.desde) params.desde = filtros.desde;
  if (filtros.hasta) params.hasta = filtros.hasta;
  if (filtros.barbero_id) params.barbero_id = filtros.barbero_id;
  if (filtros.rol) params.rol = filtros.rol;
  const { data } = await api.get(`/citas/sucursal/${sucursal_id}`, { params });
  return data.citas;
}

// filtros: { desde, hasta, barbero_ids: [...], roles: [...], sucursal_ids: [...] }
export async function obtenerAgendaGeneral(filtros = {}) {
  const params = {};
  if (filtros.desde) params.desde = filtros.desde;
  if (filtros.hasta) params.hasta = filtros.hasta;
  if (filtros.barbero_ids && filtros.barbero_ids.length > 0) params.barbero_ids = filtros.barbero_ids.join(',');
  if (filtros.roles && filtros.roles.length > 0) params.roles = filtros.roles.join(',');
  if (filtros.sucursal_ids && filtros.sucursal_ids.length > 0) params.sucursal_ids = filtros.sucursal_ids.join(',');
  const { data } = await api.get('/citas/agenda', { params });
  return data.citas;
}

export async function cambiarEstadoCita(id, estado) {
  const { data } = await api.put(`/citas/${id}/estado`, { estado });
  return data.cita;
}

// Solo manda los 2 campos que el backend acepta para mover una cita.
export async function reprogramarCita(id, { fecha_hora_inicio, barbero_id } = {}) {
  const { data } = await api.put(`/citas/${id}/reprogramar`, { fecha_hora_inicio, barbero_id });
  return data.cita;
}

export async function toggleDisponibilidad(disponible) {
  const { data } = await api.put('/citas/disponibilidad/toggle', { disponible });
  return data.usuario;
}

export async function obtenerBarberosPorSucursal(sucursal_id) {
  const { data } = await api.get(`/citas/barberos/${sucursal_id}`);
  return data.barberos;
}

export async function crearCitaCliente({ sucursal_id, barbero_id, servicio_id, fecha_hora_inicio, notas }) {
  const { data } = await api.post('/citas', { sucursal_id, barbero_id, servicio_id, fecha_hora_inicio, notas });
  return data.cita;
}