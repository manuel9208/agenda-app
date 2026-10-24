const express = require('express');
const router = express.Router();
const pedidosController = require('../controllers/pedidos.controller');
const verificarToken = require('../middlewares/verificarToken');

router.post('/', verificarToken, pedidosController.crearPedido);
router.get('/mios', verificarToken, pedidosController.listarMisPedidos);
router.get('/sucursal/:sucursal_id', verificarToken, pedidosController.listarPedidosPorSucursal);
router.put('/:id/estado', verificarToken, pedidosController.cambiarEstadoPedido);

module.exports = router;