import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AlertaModal from '../shared/AlertaModal';

export default function RegistroCliente() {
  const { registrarCliente, cargando } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    nombre: '',
    telefono: '',
    correo: '',
    fecha_nacimiento: '',
    password: '',
    confirmar: '',
  });
  const [alerta, setAlerta] = useState({ visible: false, mensaje: '', tipo: 'error' });

  function actualizar(campo, valor) {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!form.nombre.trim() || !form.telefono.trim() || !form.password.trim()) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'Nombre, teléfono y contraseña son obligatorios.' });
      return;
    }
    if (!form.correo.trim()) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'El correo es obligatorio.' });
      return;
    }
    if (form.password.length < 6) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (form.password !== form.confirmar) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'Las contraseñas no coinciden.' });
      return;
    }

    const resultado = await registrarCliente({
      nombre: form.nombre.trim(),
      telefono: form.telefono.trim(),
      correo: form.correo.trim(),
      fecha_nacimiento: form.fecha_nacimiento || null,
      password: form.password,
    });

    if (!resultado.ok) {
      setAlerta({ visible: true, tipo: 'error', mensaje: resultado.mensaje });
      return;
    }

    navigate('/cliente/perfil', { replace: true });
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-fondo px-5 font-marca py-10">
      <div className="w-full max-w-sm">

        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 rounded-2xl bg-primario flex items-center justify-center shadow-lg mb-4">
            <span className="text-secundario text-3xl font-bold">A</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Crea tu cuenta</h1>
          <p className="text-sm text-gray-500 mt-1">Agenda tus citas y gana puntos</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Nombre completo</label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => actualizar('nombre', e.target.value)}
              className="mt-1 w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Teléfono</label>
            <input
              type="tel"
              value={form.telefono}
              onChange={(e) => actualizar('telefono', e.target.value)}
              placeholder="Ej. 5512345678"
              className="mt-1 w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Correo</label>
            <input
              type="email"
              value={form.correo}
              onChange={(e) => actualizar('correo', e.target.value)}
              required
              className="mt-1 w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Fecha de nacimiento (opcional)</label>
            <input
              type="date"
              value={form.fecha_nacimiento}
              onChange={(e) => actualizar('fecha_nacimiento', e.target.value)}
              className="mt-1 w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Contraseña</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => actualizar('password', e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="mt-1 w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Confirmar contraseña</label>
            <input
              type="password"
              value={form.confirmar}
              onChange={(e) => actualizar('confirmar', e.target.value)}
              className="mt-1 w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base"
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full py-3.5 rounded-2xl bg-primario text-white font-semibold text-base shadow-md active:scale-95 transition-transform disabled:opacity-60"
          >
            {cargando ? 'Creando cuenta...' : 'Crear cuenta'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="text-primario font-semibold">Inicia sesión</Link>
        </p>
      </div>

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta({ ...alerta, visible: false })}
      />
    </div>
  );
}