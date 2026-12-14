const pool = require('../config/db');

// ------------------------------------------------------------
// Helper: valida que el producto exista, esté activo, pertenezca a la
// MISMA EMPRESA y a la sucursal (o sea global), devolviendo su precio
// y stock actual.
// ------------------------------------------------------------
async function obtenerProductoValido(client, producto_id, sucursal_id, empresa_id) {
  const { rows } = await client.query(
    `SELECT id, nombre, precio, stock, activo, sucursal_id
     FROM productos WHERE id = $1 AND empresa_id = $2`,
    [producto_id, empresa_id]
  );
  if (rows.length === 0 || !rows[0].activo) {
    const error = new Error(`El producto seleccionado ya no está disponible.`);
    error.status = 404;
    throw error;
  }
  const producto = rows[0];
  if (producto.sucursal_id && Number(producto.sucursal_id) !== Number(sucursal_id)) {
    const error = new Error(`El producto "${producto.nombre}" no está disponible en esta sucursal.`);
    error.status = 400;
    throw error;
  }
  return producto;
}

// ------------------------------------------------------------
// CREAR PEDIDO (transacción: header + detalle + descuento de stock)
// items = [{ producto_id, cantidad }, ...]
// ------------------------------------------------------------
async function crearPedido({ sucursal_id, cliente_id, items, creado_por_usuario_id, empresa_id }) {
  if (!sucursal_id || !cliente_id) {
    const error = new Error('Sucursal y cliente son obligatorios.');
    error.status = 400;
    throw error;
  }
  if (!Array.isArray(items) || items.length === 0) {
    const error = new Error('El carrito está vacío.');
    error.status = 400;
    throw error;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let total = 0;
    const detalles = [];

    for (const item of items) {
      const cantidad = Number(item.cantidad) || 0;
      if (cantidad <= 0) {
        const error = new Error('La cantidad de cada producto debe ser mayor a cero.');
        error.status = 400;
        throw error;
      }

      const producto = await obtenerProductoValido(client, item.producto_id, sucursal_id, empresa_id);

      if (producto.stock < cantidad) {
        const error = new Error(`No hay suficiente stock de "${producto.nombre}". Disponible: ${producto.stock}.`);
        error.status = 409;
        throw error;
      }

      const subtotal = Number(producto.precio) * cantidad;
      total += subtotal;
      detalles.push({ producto_id: producto.id, cantidad, precio_unitario: producto.precio });

      await client.query('UPDATE productos SET stock = stock - $1 WHERE id = $2', [cantidad, producto.id]);
    }

    const pedidoResult = await client.query(
      `INSERT INTO pedidos (sucursal_id, cliente_id, total, creado_por_usuario_id, empresa_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [sucursal_id, cliente_id, total, creado_por_usuario_id || null, empresa_id]
    );
    const pedido = pedidoResult.rows[0];

    for (const d of detalles) {
      await client.query(
        `INSERT INTO pedidos_detalle (pedido_id, producto_id, cantidad, precio_unitario, empresa_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [pedido.id, d.producto_id, d.cantidad, d.precio_unitario, empresa_id]
      );
    }

    await client.query('COMMIT');

    return { ...pedido, detalle: detalles };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// ------------------------------------------------------------
// LISTADOS
// ------------------------------------------------------------
async function obtenerDetallePedido(pedido_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT pd.*, p.nombre AS producto_nombre, p.imagen_url
     FROM pedidos_detalle pd
     JOIN productos p ON p.id = pd.producto_id
     WHERE pd.pedido_id = $1 AND pd.empresa_id = $2`,
    [pedido_id, empresa_id]
  );
  return rows;
}

async function listarPedidosPorCliente(cliente_id, empresa_id) {
  const { rows } = await pool.query(
    `SELECT pe.*, suc.nombre AS sucursal_nombre
     FROM pedidos pe
     JOIN sucursales suc ON suc.id = pe.sucursal_id
     WHERE pe.cliente_id = $1 AND pe.empresa_id = $2
     ORDER BY pe.created_at DESC`,
    [cliente_id, empresa_id]
  );
  const pedidos = rows;
  for (const pedido of pedidos) {
    pedido.detalle = await obtenerDetallePedido(pedido.id, empresa_id);
  }
  return pedidos;
}

async function listarPedidosPorSucursal(sucursal_id, empresa_id, estado) {
  const params = [sucursal_id, empresa_id];
  let query = `
    SELECT pe.*, c.nombre AS cliente_nombre, c.telefono AS cliente_telefono
    FROM pedidos pe
    JOIN clientes c ON c.id = pe.cliente_id
    WHERE pe.sucursal_id = $1 AND pe.empresa_id = $2
  `;
  if (estado) {
    params.push(estado);
    query += ` AND pe.estado = $${params.length}`;
  }
  query += ' ORDER BY pe.created_at DESC';

  const { rows } = await pool.query(query, params);
  const pedidos = rows;
  for (const pedido of pedidos) {
    pedido.detalle = await obtenerDetallePedido(pedido.id, empresa_id);
  }
  return pedidos;
}

async function obtenerPedidoPorId(id, empresa_id) {
  const { rows } = await pool.query(
    'SELECT * FROM pedidos WHERE id = $1 AND empresa_id = $2',
    [id, empresa_id]
  );
  return rows[0] || null;
}

// ------------------------------------------------------------
// CAMBIAR ESTADO (entregado / cancelado)
// Si se cancela, se repone el stock automáticamente.
// ------------------------------------------------------------
const ESTADOS_VALIDOS = ['pendiente', 'entregado', 'cancelado'];

async function cambiarEstadoPedido(id, empresa_id, nuevoEstado) {
  if (!ESTADOS_VALIDOS.includes(nuevoEstado)) {
    const error = new Error('Estado de pedido no válido.');
    error.status = 400;
    throw error;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: pedidoRows } = await client.query(
      'SELECT * FROM pedidos WHERE id = $1 AND empresa_id = $2 FOR UPDATE',
      [id, empresa_id]
    );
    if (pedidoRows.length === 0) {
      const error = new Error('Pedido no encontrado.');
      error.status = 404;
      throw error;
    }
    const pedidoActual = pedidoRows[0];

    if (pedidoActual.estado === 'cancelado' && nuevoEstado !== 'cancelado') {
      const error = new Error('Este pedido ya fue cancelado y no puede modificarse.');
      error.status = 409;
      throw error;
    }

    // Si se cancela un pedido que estaba pendiente, se repone el stock
    if (nuevoEstado === 'cancelado' && pedidoActual.estado === 'pendiente') {
      const { rows: detalle } = await client.query(
        'SELECT producto_id, cantidad FROM pedidos_detalle WHERE pedido_id = $1 AND empresa_id = $2',
        [id, empresa_id]
      );
      for (const d of detalle) {
        await client.query('UPDATE productos SET stock = stock + $1 WHERE id = $2', [d.cantidad, d.producto_id]);
      }
    }

    const { rows } = await client.query(
      `UPDATE pedidos SET estado = $1 WHERE id = $2 AND empresa_id = $3 RETURNING *`,
      [nuevoEstado, id, empresa_id]
    );

    await client.query('COMMIT');
    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  crearPedido,
  listarPedidosPorCliente,
  listarPedidosPorSucursal,
  obtenerPedidoPorId,
  obtenerDetallePedido,
  cambiarEstadoPedido,
};