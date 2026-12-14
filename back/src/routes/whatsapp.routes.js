const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const { verificarPermiso } = require('../middlewares/verificarPermiso');
const ctrl = require('../controllers/whatsapp.controller');

// adminglobal pasa siempre (verificarRol + permisos._total)
const guard = [verificarToken, verificarRol(['admin', 'gerente']), verificarPermiso('configuracion')];

router.get('/sesiones', ...guard, ctrl.listarSesiones);
router.get('/sesiones/estado', ...guard, ctrl.obtenerEstado);
router.post('/sesiones/vincular', ...guard, ctrl.vincular);
router.post('/sesiones/desconectar', ...guard, ctrl.desconectar);
router.post('/sesiones/prueba', ...guard, ctrl.enviarPrueba);

router.get('/config', ...guard, ctrl.obtenerConfig);
router.put('/config', ...guard, ctrl.guardarConfig);
router.delete('/config/sucursal/:sucursal_id', ...guard, ctrl.restablecerConfigSucursal);

router.get('/envios', ...guard, ctrl.listarEnvios);

module.exports = router;