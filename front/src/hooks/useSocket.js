import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
// El backend expone sockets en la raíz del servidor, no bajo /api.
const SOCKET_URL = API_URL.replace(/\/api\/?$/, '');

const EMPRESA_SLUG = import.meta.env.VITE_EMPRESA_SLUG;

let socketSingleton = null;

function obtenerSocket() {
  if (!socketSingleton) {
    socketSingleton = io(SOCKET_URL, {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      // Se evalúa en cada (re)conexión: siempre manda el token vigente.
      auth: (cb) =>
        cb({
          token: localStorage.getItem('agenda_token') || undefined,
          slug: EMPRESA_SLUG,
        }),
    });
  }
  return socketSingleton;
}

// Llamar al iniciar o cerrar sesión para que el servidor reasigne las salas.
export function reconectarSocket() {
  if (!socketSingleton) return;
  socketSingleton.disconnect();
  socketSingleton.connect();
}

// Uso: useSocket({ 'cita:nueva': (cita) => {...}, 'cita:actualizada': (cita) => {...} })
export default function useSocket(eventos = {}) {
  const callbacksRef = useRef(eventos);
  callbacksRef.current = eventos;

  useEffect(() => {
    const socket = obtenerSocket();
    const handlers = {};

    Object.keys(callbacksRef.current).forEach((evento) => {
      const handler = (...args) => callbacksRef.current[evento]?.(...args);
      handlers[evento] = handler;
      socket.on(evento, handler);
    });

    return () => {
      Object.keys(handlers).forEach((evento) => {
        socket.off(evento, handlers[evento]);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Object.keys(eventos).join(',')]);

  return obtenerSocket();
}