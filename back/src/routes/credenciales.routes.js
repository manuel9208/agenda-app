const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const verificarAdminGlobal = require('../middlewares/verificarAdminGlobal');
const credencialesController = require('../controllers/credenciales.controller');

// TODAS las rutas requieren sesión Y ser literalmente adminglobal (sin atajo _total).
router.get('/:proveedor', verificarToken, verificarAdminGlobal, credencialesController.listar);
router.put('/:proveedor', verificarToken, verificarAdminGlobal, credencialesController.guardar);
router.delete('/:proveedor/:clave', verificarToken, verificarAdminGlobal, credencialesController.eliminar);

module.exports = router;