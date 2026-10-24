import { useAuth } from '../../context/AuthContext';

export default function InicioAdmin() {
  const { usuario } = useAuth();
  return (
    <div>
      <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Hola, {usuario?.nombre} 👋</h1>
      <p className="text-sm text-gray-500 mt-1">Este será tu panel de control general (próximamente con métricas en vivo).</p>
    </div>
  );
}