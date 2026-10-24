const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const ctrl = require('../controllers/dispositivos.controller');

router.post('/vincular', verificarToken, ctrl.vincular);
router.get('/mios', verificarToken, ctrl.misDispositivos);
router.get('/empleado/:usuario_id', verificarToken, verificarRol(['admin', 'gerente']), ctrl.listarPorEmpleado);
router.patch('/:id/desvincular', verificarToken, verificarRol(['admin', 'gerente']), ctrl.desvincular);

module.exports = router;