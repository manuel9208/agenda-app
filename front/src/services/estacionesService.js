import api from './api';

export const estacionesService = {
  listar: (sucursalId) => api.get('/estaciones', { params: sucursalId ? { sucursal_id: sucursalId } : {} }).then(res => res.data),
  crear: (data) => api.post('/estaciones', data).then(res => res.data),
  regenerarToken: (id) => api.patch(`/estaciones/${id}/regenerar-token`).then(res => res.data),
  cambiarEstado: (id, activo) => api.patch(`/estaciones/${id}/estado`, { activo }).then(res => res.data),
};