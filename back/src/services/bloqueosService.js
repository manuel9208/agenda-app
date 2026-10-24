import api from './api';

export async function crearBloqueo({ sucursal_id, fecha_hora_inicio, fecha_hora_fin, motivo }) {
  const { data } = await api.post('/bloqueos', { sucursal_id, fecha_hora_inicio, fecha_hora_fin, motivo });
  return data.bloqueo;
}

export async function obtenerMisBloqueos(desde, hasta) {
  const params = {};
  if (desde) params.desde = desde;
  if (hasta) params.hasta = hasta;
  const { data } = await api.get('/bloqueos/mios', { params });
  return data.bloqueos;
}

export async function eliminarBloqueoService(id) {
  const { data } = await api.delete(`/bloqueos/${id}`);
  return data.bloqueo;
}