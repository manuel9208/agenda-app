import api from './api';

export const sucursalesService = {
  listar: () => api.get('/sucursales').then(res => res.data),
  crear: (data) => api.post('/sucursales', data).then(res => res.data),
  actualizar: (id, data) => api.put(`/sucursales/${id}`, data).then(res => res.data),
  cambiarEstado: (id, activo) => api.patch(`/sucursales/${id}/estado`, { activo }).then(res => res.data),
};