import api from './api';

export const rolesService = {
  listar: () => api.get('/roles').then(res => res.data),
};