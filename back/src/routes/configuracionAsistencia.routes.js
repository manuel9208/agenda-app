const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const ctrl = require('../controllers/configuracionAsistencia.controller');

// Cualquier empleado autenticado puede LEER la config (para saber qué
// métodos están habilitados al momento de checar).
router.get('/:sucursal_id', verificarToken, ctrl.obtener);

// Solo admin/gerente pueden modificarla (adminglobal siempre pasa).
router.put('/:sucursal_id', verificarToken, verificarRol(['admin', 'gerente']), ctrl.actualizar);

module.exports = router;