const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const { verificarPermiso } = require('../middlewares/verificarPermiso');
const ctrl = require('../controllers/configuracionRegional.controller');

// Pública (empresa resuelta por X-Empresa-Slug en resolveTenant)
router.get('/publico/:sucursal_id', ctrl.obtenerPublico);

router.get('/', verificarToken, verificarRol(['admin', 'gerente']), verificarPermiso('configuracion'), ctrl.obtener);
router.put('/empresa', verificarToken, verificarRol(['admin']), verificarPermiso('configuracion'), ctrl.guardarEmpresa);
router.put('/sucursal/:sucursal_id', verificarToken, verificarRol(['admin', 'gerente']), verificarPermiso('configuracion'), ctrl.guardarSucursal);

module.exports = router;