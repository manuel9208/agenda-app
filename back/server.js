require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { initSocket } = require('./src/sockets/index');

const app = express();
const server = http.createServer(app);

// Necesario en Render (y cualquier hosting detrás de proxy/balanceador)
// para que req.ip devuelva la IP real del cliente, no la del proxy.
app.set('trust proxy', 1);

app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json());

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

app.get('/', (req, res) => {
  res.json({ ok: true, sistema: 'Agenda API', version: '1.0.0' });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 Servidor Agenda corriendo en puerto ${PORT}`);
});