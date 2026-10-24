import api from './api';

export async function crearPedido({ sucursal_id, items }) {
  const payload = {
    sucursal_id,
    items: items.map((i) => ({ producto_id: i.producto_id, cantidad: i.cantidad })),
  };
  const { data } = await api.post('/pedidos', payload);
  return data.pedido;
}

export async function obtenerMisPedidos() {
  const { data } = await api.get('/pedidos/mios');
  return data.pedidos;
}

export async function cambiarEstadoPedido(id, estado) {
  const { data } = await api.put(`/pedidos/${id}/estado`, { estado });
  return data.pedido;
}