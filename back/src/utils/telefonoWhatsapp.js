const LADA_DEFAULT = '52';

function soloDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

function normalizarLada(lada) {
  const d = soloDigitos(lada);
  return d.length >= 1 && d.length <= 4 ? d : LADA_DEFAULT;
}

// Devuelve el número en formato internacional sin "+" (ej. 526721234567) o null.
function normalizarTelefono(telefono, lada = LADA_DEFAULT) {
  let d = soloDigitos(telefono);
  if (!d) return null;
  if (d.startsWith('00')) d = d.slice(2);

  const ladaFinal = normalizarLada(lada);
  if (d.length === 10) {
    d = ladaFinal + d;
  } else if (ladaFinal === '52' && d.length === 13 && d.startsWith('521')) {
    d = `52${d.slice(3)}`; // formato viejo de celulares MX
  }

  if (d.length < 11 || d.length > 15) return null;
  return d;
}

function enmascararTelefono(telefono) {
  const d = soloDigitos(telefono);
  return d.length < 4 ? '••••' : `••••${d.slice(-4)}`;
}

module.exports = { LADA_DEFAULT, soloDigitos, normalizarLada, normalizarTelefono, enmascararTelefono };