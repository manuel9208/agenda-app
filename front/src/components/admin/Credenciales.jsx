import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import TarjetaProveedor from './credenciales/TarjetaProveedor';
import PanelWhatsApp from './credenciales/PanelWhatsApp';
import AlertaModal from '../shared/AlertaModal';

const CAMPOS_CLOUDINARY = [
  { clave: 'cloud_name', label: 'Cloud Name', placeholder: 'tu-cloud-name' },
  { clave: 'api_key', label: 'API Key', placeholder: '123456789012345' },
  { clave: 'api_secret', label: 'API Secret', placeholder: 'tu-api-secret', tipo: 'password' },
];

export default function Credenciales() {
  const { usuario } = useAuth();
  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });

  // Candado visual extra (el backend YA rechaza con 403 a cualquiera que
  // no sea literalmente adminglobal, esto es solo para no mostrar ni
  // siquiera el formulario si por error se llega a esta ruta).
  if (usuario?.rol !== 'adminglobal') {
    return (
      <div className="text-center mt-16">
        <p className="text-4xl mb-3">🔒</p>
        <p className="text-gray-500 text-sm">Esta sección es exclusiva del administrador global.</p>
      </div>
    );
  }

  function notificarExito(mensaje) {
    setAlerta({ visible: true, tipo: 'exito', mensaje });
  }

  function notificarError(mensaje) {
    setAlerta({ visible: true, tipo: 'error', mensaje });
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Credenciales de Proveedores</h1>
        <p className="text-sm text-gray-500 mt-1">
          Estas llaves se guardan cifradas y solo tú puedes verlas o editarlas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-4xl">
        <TarjetaProveedor
          proveedor="cloudinary"
          titulo="Cloudinary"
          icono="🖼️"
          campos={CAMPOS_CLOUDINARY}
          onGuardado={notificarExito}
          onError={notificarError}
        />

        <PanelWhatsApp onExito={notificarExito} onError={notificarError} />
      </div>

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta((prev) => ({ ...prev, visible: false }))}
      />
    </div>
  );
}