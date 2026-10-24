import api from './api';

export const configuracionAsistenciaService = {
  obtener: (sucursalId) => api.get(`/configuracion-asistencia/${sucursalId}`).then(res => res.data),
  actualizar: (sucursalId, data) => api.put(`/configuracion-asistencia/${sucursalId}`, data).then(res => res.data),
};