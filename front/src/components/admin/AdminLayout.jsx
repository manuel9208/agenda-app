import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { MODULOS_SISTEMA } from '../../config/modulosSistema';

// Módulos que viven DENTRO del layout de admin (con sidebar).
// "caja" queda fuera porque es una pantalla independiente para
// barberos/jefes encargados de cobrar, no parte del panel admin.
const MODULOS_DENTRO_DEL_ADMIN = ['sucursales', 'personal', 'catalogo', 'agenda', 'asistencia', 'configuracion'];

export default function AdminLayout() {
  const { usuario, logout, tienePermiso } = useAuth();
  const [menuAbierto, setMenuAbierto] = useState(false);

  const esAdminGlobal = usuario?.rol === 'adminglobal';

  // "Inicio" siempre visible para cualquiera que haya entrado al panel.
  // El resto de módulos se filtran dinámicamente según permisos reales
  // del usuario logueado (adminglobal ve todo por el flag _total).
  const menuItems = [
    { to: '/admin', label: 'Inicio', icon: '🏠', fin: true },
    ...MODULOS_SISTEMA
      .filter((m) => MODULOS_DENTRO_DEL_ADMIN.includes(m.clave) && tienePermiso(m.clave))
      .map((m) => ({ to: m.ruta, label: m.label, icon: m.icono, fin: false })),
  ];

  // "Credenciales" es EXCLUSIVO de adminglobal, nunca pasa por el sistema
  // de permisos normal (ni siquiera un admin con permisos._total la ve).
  // Por eso NO vive en modulosSistema.js ni en MODULOS_DENTRO_DEL_ADMIN,
  // se inyecta aparte aquí mismo, condicionado al rol exacto.
  const menuItemsConCredenciales = esAdminGlobal
    ? [...menuItems, { to: '/admin/credenciales', label: 'Credenciales', icon: '🔐', fin: false }]
    : menuItems;

  return (
    <div className="min-h-screen bg-gray-50 font-marca flex">

      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:flex-col w-64 bg-primario text-white min-h-screen sticky top-0">
        <div className="px-6 py-6 border-b border-white/10">
          <h1 className="text-xl font-bold text-secundario">Agenda</h1>
          <p className="text-xs text-white/50 mt-1">Panel de Administración</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {menuItemsConCredenciales.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.fin}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                  isActive ? 'bg-secundario text-primario' : 'text-white/70 hover:bg-white/10'
                }`
              }
            >
              <span>{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-6 py-4 border-t border-white/10">
          <p className="text-sm font-semibold truncate">{usuario?.nombre}</p>
          <p className="text-xs text-white/50 capitalize">{usuario?.rol}</p>
          <button
            onClick={logout}
            className="mt-3 w-full py-2 rounded-xl bg-white/10 text-sm font-medium active:scale-95 transition-transform"
          >
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Contenido */}
      <div className="flex-1 flex flex-col min-h-screen">

        {/* Topbar Mobile */}
        <header className="md:hidden flex items-center justify-between px-5 py-4 bg-primario text-white sticky top-0 z-30">
          <h1 className="text-lg font-bold text-secundario">Agenda</h1>
          <button
            onClick={() => setMenuAbierto(true)}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 active:scale-90 transition-transform"
          >
            ☰
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
          <Outlet />
        </main>

        {/* Bottom Nav Mobile */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex justify-around py-2 z-30">
          {menuItems.slice(0, 4).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.fin}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                  isActive ? 'text-primario' : 'text-gray-400'
                }`
              }
            >
              <span className="text-lg">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Drawer Mobile (menú completo) */}
      {menuAbierto && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMenuAbierto(false)} />
          <div className="absolute right-0 top-0 h-full w-72 bg-primario text-white p-6 animate-fadeIn">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-lg font-bold text-secundario">Menú</h2>
              <button onClick={() => setMenuAbierto(false)} className="w-8 h-8 rounded-full bg-white/10">✕</button>
            </div>
            <nav className="space-y-1">
              {menuItemsConCredenciales.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.fin}
                  onClick={() => setMenuAbierto(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium ${
                      isActive ? 'bg-secundario text-primario' : 'text-white/70'
                    }`
                  }
                >
                  <span>{item.icon}</span>
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-8 pt-4 border-t border-white/10">
              <p className="text-sm font-semibold">{usuario?.nombre}</p>
              <p className="text-xs text-white/50 capitalize">{usuario?.rol}</p>
              <button
                onClick={logout}
                className="mt-3 w-full py-2 rounded-xl bg-white/10 text-sm font-medium"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}