const express = require('express');
const router = express.Router();
const verificarToken = require('../middlewares/verificarToken');
const { verificarRol } = require('../middlewares/verificarRol');
const ctrl = require('../controllers/roles.controller');

router.get('/', verificarToken, verificarRol(['admin', 'gerente']), ctrl.listar);

module.exports = router;