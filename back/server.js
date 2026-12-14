require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { initSocket } = require('./src/sockets/index');
const resolveTenant = require('./src/middlewares/resolveTenant');
const { opcionesCors } = require('./src/config/cors');
const whatsappService = require('./src/services/whatsapp.service');
const { iniciarJobRecordatorios } = require('./src/jobs/recordatoriosCitas.job');

const app = express();
const server = http.createServer(app);

// Necesario en Render (y cualquier hosting detrás de proxy/balanceador)
// para que req.ip devuelva la IP real del cliente, no la del proxy.
app.set('trust proxy', 1);

app.use(cors(opcionesCors));
app.use(express.json());

// Monitoreo (antes de resolveTenant: no requiere empresa ni sesión).
app.get('/salud', (req, res) => {
  res.json({ ok: true, hora: new Date().toISOString() });
});

// Middleware GLOBAL multi-tenant: resuelve req.empresa_id antes de que
// cualquier ruta/controlador se ejecute (por JWT si hay sesión, o por
// el header X-Empresa-Slug en rutas públicas). Ver src/middlewares/resolveTenant.js
app.use(resolveTenant);

initSocket(server);

// Rutas
app.use('/api/auth', require('./src/routes/auth.routes'));
app.use('/api/sucursales', require('./src/routes/sucursales.routes'));
app.use('/api/roles', require('./src/routes/roles.routes'));
app.use('/api/usuarios', require('./src/routes/usuarios.routes'));
app.use('/api/configuracion-asistencia', require('./src/routes/configuracionAsistencia.routes'));
app.use('/api/estaciones', require('./src/routes/estaciones.routes'));
app.use('/api/dispositivos', require('./src/routes/dispositivos.routes'));
app.use('/api/asistencia', require('./src/routes/asistencia.routes'));
app.use('/api/clientes', require('./src/routes/clientes.routes'));
app.use('/api/catalogo', require('./src/routes/catalogo.routes'));
app.use('/api/citas', require('./src/routes/citas.routes'));
app.use('/api/pedidos', require('./src/routes/pedidos.routes'));
app.use('/api/bloqueos', require('./src/routes/bloqueos.routes'));
app.use('/api/uploads', require('./src/routes/uploads.routes'));
app.use('/api/credenciales', require('./src/routes/credenciales.routes'));
app.use('/api/whatsapp', require('./src/routes/whatsapp.routes'));
app.use('/api/configuracion-regional', require('./src/routes/configuracionRegional.routes'));

app.get('/', (req, res) => {
  res.json({ ok: true, sistema: 'Agenda API', version: '1.0.0' });
});

// Baileys a veces rechaza promesas internas sin manejar; lo registramos
// en vez de tumbar el servidor completo.
process.on('unhandledRejection', (motivo) => {
  console.error('⚠️ Promesa rechazada sin manejar:', motivo?.message || motivo);
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 Servidor Agenda corriendo en puerto ${PORT}`);
  whatsappService.restaurarSesiones().catch((e) => console.error('[WhatsApp] Error al restaurar sesiones:', e.message));
  iniciarJobRecordatorios();
});