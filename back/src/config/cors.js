// Lista blanca de orígenes para Express y Socket.io.
// CLIENT_URL admite varios dominios separados por coma:
// CLIENT_URL=https://cliente1.vercel.app,https://cliente2.com
const ORIGENES_DESARROLLO = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
];

function limpiar(origen) {
  return String(origen || '').trim().replace(/\/$/, '');
}

function obtenerOrigenesPermitidos() {
  const lista = String(process.env.CLIENT_URL || '')
    .split(',')
    .map(limpiar)
    .filter((o) => o && o !== '*');

  if (lista.length > 0) return lista;

  if (process.env.NODE_ENV === 'production') {
    console.warn('⚠️ CLIENT_URL vacío en producción: ningún navegador podrá consumir la API.');
    return [];
  }
  console.warn('⚠️ CLIENT_URL vacío: solo se permiten orígenes locales de desarrollo.');
  return ORIGENES_DESARROLLO;
}

const origenesPermitidos = obtenerOrigenesPermitidos();

// Sin "origin" = petición servidor-a-servidor, curl o monitoreo: se permite
// (el CORS solo protege navegadores; la seguridad real es el token).
function validarOrigen(origin, callback) {
  if (!origin) return callback(null, true);
  if (origenesPermitidos.includes(limpiar(origin))) return callback(null, true);
  return callback(null, false);
}

const opcionesCors = {
  origin: validarOrigen,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
};

module.exports = { origenesPermitidos, validarOrigen, opcionesCors };