// Reemplazo de useMultiFileAuthState: guarda la sesión de Baileys en
// PostgreSQL, cifrada con AES-256-GCM (misma utilería que credenciales).
const { initAuthCreds, BufferJSON, proto } = require('@whiskeysockets/baileys');
const { cifrar, descifrar } = require('../utils/cifrado');
const repo = require('../repositories/whatsapp.repository');

function serializar(valor) {
  return JSON.stringify(valor, BufferJSON.replacer);
}

function deserializar(texto) {
  return JSON.parse(texto, BufferJSON.reviver);
}

async function usarAuthStatePostgres({ empresaId, sucursalId = null, claveSesion }) {
  async function leerVarios(tipos) {
    const filas = await repo.leerDatosAuth(empresaId, claveSesion, tipos);
    const mapa = {};
    for (const fila of filas) {
      try {
        const texto = descifrar({ valorCifrado: fila.valor_cifrado, iv: fila.iv, authTag: fila.auth_tag });
        mapa[fila.tipo_dato] = deserializar(texto);
      } catch (error) {
        console.error(`[WhatsApp] No se pudo descifrar ${fila.tipo_dato} de ${claveSesion}:`, error.message);
      }
    }
    return mapa;
  }

  async function escribirVarios(entradas) {
    const unicos = new Map();
    for (const { tipo, valor } of entradas) unicos.set(tipo, valor);
    const items = [];
    for (const [tipo, valor] of unicos) {
      const { valorCifrado, iv, authTag } = cifrar(serializar(valor));
      items.push({ tipo, valorCifrado, iv, authTag });
    }
    await repo.guardarDatosAuth(empresaId, sucursalId, claveSesion, items);
  }

  const existentes = await leerVarios(['creds']);
  const creds = existentes.creds || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const mapa = await leerVarios(ids.map((id) => `${type}-${id}`));
          const data = {};
          for (const id of ids) {
            let valor = mapa[`${type}-${id}`];
            if (type === 'app-state-sync-key' && valor) {
              valor = proto.Message.AppStateSyncKeyData.fromObject(valor);
            }
            data[id] = valor;
          }
          return data;
        },
        set: async (data) => {
          const escribir = [];
          const borrar = [];
          for (const categoria of Object.keys(data)) {
            for (const id of Object.keys(data[categoria])) {
              const valor = data[categoria][id];
              const tipo = `${categoria}-${id}`;
              if (valor) escribir.push({ tipo, valor });
              else borrar.push(tipo);
            }
          }
          if (escribir.length) await escribirVarios(escribir);
          if (borrar.length) await repo.borrarDatosAuth(empresaId, claveSesion, borrar);
        },
      },
    },
    saveCreds: () => escribirVarios([{ tipo: 'creds', valor: creds }]),
    borrarSesion: () => repo.borrarSesionCompleta(empresaId, claveSesion),
  };
}

module.exports = { usarAuthStatePostgres };