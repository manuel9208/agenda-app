import api from './api';

export const usuariosService = {
  listar: (sucursal_id) => api.get('/usuarios', { params: sucursal_id ? { sucursal_id } : {} }).then(res => res.data),
  crear: (data) => api.post('/usuarios', data).then(res => res.data),
  actualizar: (id, data) => api.put(`/usuarios/${id}`, data).then(res => res.data),
  cambiarEstado: (id, activo) => api.patch(`/usuarios/${id}/estado`, { activo }).then(res => res.data),
  resetearPassword: (id, nuevaPassword) => api.patch(`/usuarios/${id}/password`, { nuevaPassword }).then(res => res.data),
};