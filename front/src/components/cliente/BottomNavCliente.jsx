import { NavLink } from 'react-router-dom';
import { useCarrito } from '../../context/CarritoContext';

const ITEMS = [
  {
    to: '/',
    label: 'Menú',
    end: true,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
        <path d="M11.47 3.84a.75.75 0 011.06 0l8.69 8.69a.75.75 0 101.06-1.06l-8.689-8.69a2.25 2.25 0 00-3.182 0l-8.69 8.69a.75.75 0 001.061 1.06l8.69-8.69z" />
        <path d="M12 5.432l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 01-.75-.75v-4.5a.75.75 0 00-.75-.75h-3a.75.75 0 00-.75.75V21a.75.75 0 01-.75.75H5.625a1.875 1.875 0 01-1.875-1.875v-6.198a2.29 2.29 0 00.091-.086L12 5.432z" />
      </svg>
    ),
  },
  {
    to: '/carrito',
    label: 'Carrito',
    end: false,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
        <path fillRule="evenodd" d="M7.5 6v.75H5.513c-.96 0-1.764.724-1.865 1.679l-1.263 12A1.875 1.875 0 004.25 22.5h15.5a1.875 1.875 0 001.865-2.071l-1.263-12a1.875 1.875 0 00-1.865-1.679H16.5V6a4.5 4.5 0 10-9 0zM12 3a3 3 0 00-3 3v.75h6V6a3 3 0 00-3-3zm-3 8.25a3 3 0 106 0v-.75a.75.75 0 011.5 0v.75a4.5 4.5 0 11-9 0v-.75a.75.75 0 011.5 0v.75z" clipRule="evenodd" />
      </svg>
    ),
  },
  {
    to: '/cliente/perfil',
    label: 'Perfil',
    end: false,
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
        <path fillRule="evenodd" d="M18.685 19.097A9.723 9.723 0 0021.75 12c0-5.385-4.365-9.75-9.75-9.75S2.25 6.615 2.25 12a9.723 9.723 0 003.065 7.097A9.716 9.716 0 0012 21.75a9.716 9.716 0 006.685-2.653zm-12.54-1.285A7.486 7.486 0 0112 15a7.486 7.486 0 015.855 2.812A8.224 8.224 0 0112 20.25a8.224 8.224 0 01-5.855-2.438zM15.75 9a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" clipRule="evenodd" />
      </svg>
    ),
  },
];

export default function BottomNavCliente() {
  const { cantidadTotal } = useCarrito();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-1 bg-white/95 backdrop-blur-xl rounded-full shadow-[0_8px_30px_rgba(0,0,0,0.12)] border border-gray-100 px-2 py-2">
        {ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `relative flex items-center gap-2 rounded-full transition-all duration-200 ${
                isActive ? 'bg-primario text-white px-4 py-2.5 shadow-md' : 'text-gray-400 px-3 py-2.5 hover:text-gray-600'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="relative">
                  {item.icon}
                  {item.to === '/carrito' && cantidadTotal > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-secundario text-primario text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                      {cantidadTotal > 9 ? '9+' : cantidadTotal}
                    </span>
                  )}
                </span>
                <span
                  className={`text-xs font-semibold whitespace-nowrap overflow-hidden transition-all duration-200 ${
                    isActive ? 'max-w-[80px] opacity-100 ml-0.5' : 'max-w-0 opacity-0'
                  }`}
                >
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}