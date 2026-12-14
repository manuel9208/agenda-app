const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

// Errores de conexión/acceso: no tiene sentido seguir intentando.
const CODIGOS_FATALES = new Set([
  '28P01', '28000', '3D000', '57P01', '57P03', '08001', '08006',
  'ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET',
]);

// Divide el SQL en sentencias respetando comentarios, comillas y bloques $$ (DO $$ ... $$).
function dividirSentencias(sql) {
  const sentencias = [];
  let actual = '';
  let lineaInicio = 1;
  let linea = 1;
  let i = 0;
  let enComillaSimple = false;
  let enIdentificador = false;
  let enComentarioLinea = false;
  let enComentarioBloque = false;
  let dollarTag = null;

  const agregar = (texto) => {
    if (!actual.trim() && texto.trim()) lineaInicio = linea;
    actual += texto;
  };

  while (i < sql.length) {
    const c = sql[i];
    const sig = sql[i + 1];
    if (c === '\n') linea++;

    if (enComentarioLinea) {
      if (c === '\n') { enComentarioLinea = false; actual += c; }
      i++; continue;
    }
    if (enComentarioBloque) {
      if (c === '*' && sig === '/') { enComentarioBloque = false; i += 2; } else { i++; }
      continue;
    }
    if (dollarTag) {
      if (sql.startsWith(dollarTag, i)) { actual += dollarTag; i += dollarTag.length; dollarTag = null; }
      else { actual += c; i++; }
      continue;
    }
    if (enComillaSimple) {
      actual += c;
      if (c === "'") {
        if (sig === "'") { actual += sig; i += 2; continue; }
        enComillaSimple = false;
      }
      i++; continue;
    }
    if (enIdentificador) {
      actual += c;
      if (c === '"') enIdentificador = false;
      i++; continue;
    }

    if (c === '-' && sig === '-') { enComentarioLinea = true; i += 2; continue; }
    if (c === '/' && sig === '*') { enComentarioBloque = true; i += 2; continue; }
    if (c === "'") { agregar(c); enComillaSimple = true; i++; continue; }
    if (c === '"') { agregar(c); enIdentificador = true; i++; continue; }
    if (c === '$') {
      const m = sql.slice(i, i + 64).match(/^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/);
      if (m) { agregar(m[0]); dollarTag = m[0]; i += m[0].length; continue; }
    }
    if (c === ';') {
      const texto = actual.trim();
      if (texto) sentencias.push({ texto, linea: lineaInicio });
      actual = '';
      i++; continue;
    }

    agregar(c);
    i++;
  }

  const resto = actual.trim();
  if (resto) sentencias.push({ texto: resto, linea: lineaInicio });
  return sentencias;
}

function resumir(texto) {
  const plano = texto.replace(/\s+/g, ' ');
  return plano.length > 110 ? `${plano.slice(0, 110)}…` : plano;
}

async function runSchema() {
  const inicio = Date.now();
  let exitosas = 0;
  let total = 0;
  const errores = [];
  let detenido = false;

  try {
    const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
    const sentencias = dividirSentencias(sql);
    total = sentencias.length;
    console.log(`⏳ Ejecutando schema.sql: ${total} sentencias, una por una...`);

    for (let n = 0; n < sentencias.length; n++) {
      const { texto, linea } = sentencias[n];
      try {
        await pool.query(texto);
        exitosas++;
      } catch (error) {
        errores.push({ numero: n + 1, linea, codigo: error.code, mensaje: error.message });
        console.error(`❌ Sentencia #${n + 1} (línea ${linea}) [${error.code || 'sin código'}]: ${error.message}`);
        console.error(`   → ${resumir(texto)}`);
        if (CODIGOS_FATALES.has(error.code)) {
          console.error('⛔ Error de conexión o acceso a la BD. Se detiene la sincronización.');
          detenido = true;
          break;
        }
      }
    }
  } catch (error) {
    console.error('❌ No se pudo leer schema.sql:', error.message);
    errores.push({ numero: 0, linea: 0, codigo: 'LECTURA', mensaje: error.message });
    detenido = true;
  } finally {
    await pool.end().catch(() => {});
  }

  const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
  console.log(`📋 Resumen: ${exitosas}/${total} sentencias OK, ${errores.length} con error, ${segundos}s.`);

  if (errores.length === 0) {
    console.log('✅ Base de datos sincronizada correctamente.');
    return;
  }

  const tolerar = process.env.SCHEMA_TOLERAR_ERRORES === 'true' && !detenido;
  if (tolerar) {
    console.warn('⚠️ Hubo errores, pero SCHEMA_TOLERAR_ERRORES=true: el deploy continúa.');
  } else {
    console.error('⛔ Sincronización con errores: el deploy se detiene para que lo revises.');
    process.exitCode = 1;
  }
}

runSchema();