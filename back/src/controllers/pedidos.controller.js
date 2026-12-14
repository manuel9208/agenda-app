const pedidosService = require('../services/pedidos.service');
const { getIO } = require('../sockets/index');

function esCliente(req) {
  return req.usuario && req.usuario.tipo === 'cliente';
}

// ------------------------------------------------------------
// CREAR PEDIDO
// ------------------------------------------------------------
async function crearPedido(req, res) {
  try {
    const { sucursal_id, items } = req.body;
    let { cliente_id } = req.body;
    let creado_por_usuario_id = null;

    if (esCliente(req)) {
      cliente_id = req.usuario.id; // el cliente solo compra para sí mismo
    } else {
      creado_por_usuario_id = req.usuario.id;
      if (!cliente_id) {
        return res.status(400).json({ error: 'Debes indicar el cliente para el cual se registra el pedido.' });
      }
    }

    const pedido = await pedidosService.crearPedido({
      sucursal_id, cliente_id, items, creado_por_usuario_id,
      empresa_id: req.usuario.empresa_id,
    });

    getIO().emit('pedido:nuevo', pedido);

    res.status(201).json({ pedido });
  } catch (error) {
    console.error('Error al crear pedido:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al crear el pedido.' });
  }
}

// ------------------------------------------------------------
// LISTAR "MIS PEDIDOS" (cliente)
// ------------------------------------------------------------
async function listarMisPedidos(req, res) {
  try {
    if (!esCliente(req)) {
      return res.status(403).json({ error: 'Esta sección es exclusiva de clientes.' });
    }
    const pedidos = await pedidosService.listarPedidosPorCliente(req.usuario.id, req.usuario.empresa_id);
    res.json({ pedidos });
  } catch (error) {
    console.error('Error al listar mis pedidos:', error.message);
    res.status(500).json({ error: 'Error del servidor al listar tus pedidos.' });
  }
}

// ------------------------------------------------------------
// LISTAR PEDIDOS DE UNA SUCURSAL (staff)
// ------------------------------------------------------------
async function listarPedidosPorSucursal(req, res) {
  try {
    if (esCliente(req)) {
      return res.status(403).json({ error: 'No tienes permiso para ver esta información.' });
    }
    const { sucursal_id } = req.params;
    const { estado } = req.query;
    const pedidos = await pedidosService.listarPedidosPorSucursal(sucursal_id, req.usuario.empresa_id, estado);
    res.json({ pedidos });
  } catch (error) {
    console.error('Error al listar pedidos de sucursal:', error.message);
    res.status(500).json({ error: 'Error del servidor al listar los pedidos.' });
  }
}

// ------------------------------------------------------------
// CAMBIAR ESTADO (entregar / cancelar)
// ------------------------------------------------------------
async function cambiarEstadoPedido(req, res) {
  try {
    const { estado } = req.body;

    if (esCliente(req)) {
      // El cliente solo puede cancelar su propio pedido, y solo si sigue pendiente
      const pedido = await pedidosService.obtenerPedidoPorId(req.params.id, req.usuario.empresa_id);
      if (!pedido || pedido.cliente_id !== req.usuario.id) {
        return res.status(403).json({ error: 'No tienes permiso sobre este pedido.' });
      }
      if (estado !== 'cancelado') {
        return res.status(403).json({ error: 'Como cliente, solo puedes cancelar tu pedido.' });
      }
    }

    const pedido = await pedidosService.cambiarEstadoPedido(req.params.id, req.usuario.empresa_id, estado);
    getIO().emit('pedido:actualizado', pedido);
    res.json({ pedido });
  } catch (error) {
    console.error('Error al cambiar estado de pedido:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al actualizar el pedido.' });
  }
}

module.exports = {
  crearPedido,
  listarMisPedidos,
  listarPedidosPorSucursal,
  cambiarEstadoPedido,
};