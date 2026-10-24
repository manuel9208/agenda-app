const express = require('express');
const router = express.Router();
const catalogoController = require('../controllers/catalogo.controller');
const verificarToken = require('../middlewares/verificarToken');
const { verificarPermiso } = require('../middlewares/verificarPermiso');

// ------------------------------------------------------------
// RUTAS PÚBLICAS (home del cliente, sin login, se filtran por sucursal)
// ------------------------------------------------------------
router.get('/servicios/publico', catalogoController.listarServiciosPublico);
router.get('/productos/publico', catalogoController.listarProductosPublico);

// ------------------------------------------------------------
// RUTAS ADMINISTRATIVAS (requieren login + permiso de módulo "catalogo")
// ------------------------------------------------------------
router.get('/servicios', verificarToken, verificarPermiso('catalogo'), catalogoController.listarServiciosAdmin);
router.post('/servicios', verificarToken, verificarPermiso('catalogo'), catalogoController.crearServicio);
router.put('/servicios/:id', verificarToken, verificarPermiso('catalogo'), catalogoController.actualizarServicio);
router.delete('/servicios/:id', verificarToken, verificarPermiso('catalogo'), catalogoController.eliminarServicio);

router.get('/productos', verificarToken, verificarPermiso('catalogo'), catalogoController.listarProductosAdmin);
router.post('/productos', verificarToken, verificarPermiso('catalogo'), catalogoController.crearProducto);
router.put('/productos/:id', verificarToken, verificarPermiso('catalogo'), catalogoController.actualizarProducto);
router.delete('/productos/:id', verificarToken, verificarPermiso('catalogo'), catalogoController.eliminarProducto);

module.exports = router;