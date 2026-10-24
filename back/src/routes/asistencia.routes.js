const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const ctrl = require('../controllers/asistencia.controller');

router.post('/checar', verificarToken, ctrl.registrarChecado);
router.get('/mias', verificarToken, ctrl.misAsistencias);
router.get('/pendientes/:sucursal_id', verificarToken, verificarRol(['admin', 'gerente']), ctrl.pendientesRevision);
router.patch('/:id/corregir', verificarToken, verificarRol(['admin', 'gerente']), ctrl.corregir);

module.exports = router;