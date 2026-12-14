-- =========================================================
-- AGENDA | BARBERÍA WHITE-LABEL — ARCHIVO MAESTRO DE BD
-- =========================================================
-- REGLA DE ORO: Este archivo SOLO CRECE. Nunca se elimina
-- contenido anterior. Todo bloque nuevo usa IF NOT EXISTS /
-- ADD COLUMN IF NOT EXISTS / ON CONFLICT DO NOTHING para que
-- se pueda ejecutar las veces que sea necesario sin romper
-- datos existentes.
-- =========================================================

-- ---------------------------------------------------------
-- BLOQUE 1: SUCURSALES (multi-tenant físico de la marca)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS sucursales (
    id              SERIAL PRIMARY KEY,
    nombre          VARCHAR(150) NOT NULL,
    direccion       VARCHAR(255),
    telefono        VARCHAR(20),
    activo          BOOLEAN DEFAULT TRUE,
    creado_en       TIMESTAMP DEFAULT NOW()
);

-- ---------------------------------------------------------
-- BLOQUE 2: CONFIGURACIÓN (Marca Blanca)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS configuracion (
    id                  SERIAL PRIMARY KEY,
    sucursal_id         INTEGER REFERENCES sucursales(id) ON DELETE CASCADE,
    nombre_marca        VARCHAR(150) DEFAULT 'Mi Barbería',
    logo_url            TEXT,
    imagen_fondo_url    TEXT,
    color_primario      VARCHAR(20) DEFAULT '#111111',
    color_secundario    VARCHAR(20) DEFAULT '#D4AF37',
    color_fondo         VARCHAR(20) DEFAULT '#FFFFFF',
    fuente              VARCHAR(80) DEFAULT 'Poppins',
    horario_apertura    TIME DEFAULT '09:00',
    horario_cierre      TIME DEFAULT '20:00',
    moneda              VARCHAR(10) DEFAULT 'MXN',
    actualizado_en      TIMESTAMP DEFAULT NOW()
);

-- Config global por default (sucursal_id NULL = default general)
INSERT INTO configuracion (sucursal_id, nombre_marca)
SELECT NULL, 'Mi Barbería'
WHERE NOT EXISTS (SELECT 1 FROM configuracion WHERE sucursal_id IS NULL);

-- ---------------------------------------------------------
-- BLOQUE 3: ROLES (catálogo controlado)
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    id          SERIAL PRIMARY KEY,
    clave       VARCHAR(30) UNIQUE NOT NULL,
    nombre      VARCHAR(50) NOT NULL,
    protegido   BOOLEAN DEFAULT FALSE -- true = invisible/inmodificable en UI (adminglobal)
);

INSERT INTO roles (clave, nombre, protegido) VALUES
    ('adminglobal', 'Administrador Global', TRUE),
    ('admin',       'Administrador',        FALSE),
    ('gerente',     'Gerente de Sucursal',  FALSE),
    ('jefe',        'Jefe de Turno',        FALSE),
    ('barbero',     'Barbero',              FALSE)
ON CONFLICT (clave) DO NOTHING;

-- ---------------------------------------------------------
-- BLOQUE 4: USUARIOS (empleados + adminglobal)
-- Teléfono = llave real de identidad, única e inmutable.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id                      SERIAL PRIMARY KEY,
    nombre                  VARCHAR(150) NOT NULL,
    telefono                VARCHAR(20) UNIQUE NOT NULL,
    usuario_login           VARCHAR(50) UNIQUE,
    password_hash           TEXT NOT NULL,
    rol_id                  INTEGER REFERENCES roles(id),
    sucursal_id             INTEGER REFERENCES sucursales(id),
    foto_url                TEXT,
    huella_credencial_id    TEXT,
    huella_public_key       TEXT,
    activo                  BOOLEAN DEFAULT TRUE,
    creado_en               TIMESTAMP DEFAULT NOW()
);

-- ---------------------------------------------------------
-- BLOQUE 5: HORARIOS DE EMPLEADOS
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS horarios_empleados (
    id              SERIAL PRIMARY KEY,
    usuario_id      INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
    dia_semana      SMALLINT NOT NULL, -- 0=Domingo ... 6=Sábado
    hora_entrada    TIME NOT NULL,
    hora_salida     TIME NOT NULL
);

-- ---------------------------------------------------------
-- BLOQUE 6: CLIENTES
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS clientes (
    id                      SERIAL PRIMARY KEY,
    nombre                  VARCHAR(150) NOT NULL,
    telefono                VARCHAR(20) UNIQUE NOT NULL,
    fecha_nacimiento        DATE,
    puntos                  INTEGER DEFAULT 0,
    password_hash           TEXT,
    huella_credencial_id    TEXT,
    huella_public_key       TEXT,
    fecha_registro          TIMESTAMP DEFAULT NOW(),
    activo                  BOOLEAN DEFAULT TRUE
);

-- ---------------------------------------------------------
-- BLOQUE 7: USUARIO ADMINGLOBAL (tú, único e invisible) node generarHash.js
-- ---------------------------------------------------------
INSERT INTO usuarios (nombre, telefono, usuario_login, password_hash, rol_id, sucursal_id)
SELECT
    'AdmiGlobalManuel',
    '6721190608',
    'superadmin',
    '$2b$10$wsIJfjClZYUClmlaXaeHG.LzRDKuowsO3.P4b8bmjuny564Jq9BM2',
    (SELECT id FROM roles WHERE clave = 'adminglobal'),
    NULL
WHERE NOT EXISTS (
    SELECT 1 FROM usuarios WHERE telefono = '6721190608'
);

-- ---------------------------------------------------------
-- BLOQUE 8: RESET DE CONTRASEÑA - ADMINGLOBAL (Manuel)
-- ---------------------------------------------------------
--UPDATE usuarios
--SET password_hash = '$2b$10$9qlrHOn04Tv2IOP9EnGR4eTE30iItIcB3lNhErbpioLAXsKrou0BO'
--WHERE telefono = '6721190608';


-- ---------------------------------------------------------
-- BLOQUE 9: JERARQUÍA DE ROLES Y PERMISOS POR EMPLEADO
-- ---------------------------------------------------------

-- Nivel jerárquico: entre más bajo el número, más autoridad.
-- Regla de negocio: un usuario solo puede crear/editar/desactivar
-- usuarios con nivel_jerarquico ESTRICTAMENTE mayor al suyo.
ALTER TABLE roles ADD COLUMN IF NOT EXISTS nivel_jerarquico INTEGER;

UPDATE roles SET nivel_jerarquico = 0 WHERE clave = 'adminglobal';
UPDATE roles SET nivel_jerarquico = 1 WHERE clave = 'admin';
UPDATE roles SET nivel_jerarquico = 2 WHERE clave = 'gerente';
UPDATE roles SET nivel_jerarquico = 3 WHERE clave = 'jefe';
UPDATE roles SET nivel_jerarquico = 4 WHERE clave = 'barbero';

-- Permisos de módulos/pantallas, por EMPLEADO INDIVIDUAL.
-- JSON genérico tipo { "sucursales": true, "personal": false, ... }.
-- El backend NUNCA valida nombres de módulos específicos (son libres,
-- se agregan solo en el frontend). Solo valida que quien otorga un
-- permiso en "true" también lo tenga en "true" en su propio registro.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS permisos JSONB DEFAULT '{}'::jsonb;

------------------------------------------------------------
-- BLOQUE 10: MÓDULO DE ASISTENCIA / CHECADO BIOMÉTRICO
-- ---------------------------------------------------------

-- PIN de acceso rápido para checado (independiente de la contraseña normal).
-- Se guarda con bcrypt, igual que la contraseña.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS pin_hash TEXT;

-- Coordenadas de cada sucursal, necesarias para validar geolocalización.
ALTER TABLE sucursales ADD COLUMN IF NOT EXISTS latitud NUMERIC(10,7);
ALTER TABLE sucursales ADD COLUMN IF NOT EXISTS longitud NUMERIC(10,7);

-- Configuración de asistencia, UNA fila por sucursal. Todo lo que aquí
-- se guarda es lo que hace que el módulo sea 100% configurable sin
-- tocar backend: métodos habilitados, validación de ubicación y
-- tipos de checado disponibles (entrada/salida ya, comida a futuro).
CREATE TABLE IF NOT EXISTS configuracion_asistencia (
    id                              SERIAL PRIMARY KEY,
    sucursal_id                     INTEGER UNIQUE REFERENCES sucursales(id) ON DELETE CASCADE,

    metodo_huella_estacion_habilitado  BOOLEAN DEFAULT FALSE,
    metodo_pin_habilitado              BOOLEAN DEFAULT FALSE,
    metodo_webauthn_movil_habilitado   BOOLEAN DEFAULT FALSE,

    -- 'gps' | 'ip' | 'ambos' | 'ninguna'
    validacion_modo                 VARCHAR(10) DEFAULT 'ninguna',
    radio_metros                    INTEGER DEFAULT 80,
    ip_fija_sucursal                VARCHAR(45),

    margen_horas_salida_olvidada    INTEGER DEFAULT 2,

    -- JSON genérico y escalable: hoy solo entrada/salida, mañana se
    -- agregan claves nuevas (ej. "comida") sin alterar la tabla.
    tipos_checado_habilitados       JSONB DEFAULT '{"entrada_salida": true, "comida": false}'::jsonb,

    actualizado_en                  TIMESTAMP DEFAULT NOW()
);

-- Estaciones físicas de checado (una fila por lector instalado).
CREATE TABLE IF NOT EXISTS estaciones_checado (
    id              SERIAL PRIMARY KEY,
    sucursal_id     INTEGER REFERENCES sucursales(id) ON DELETE CASCADE,
    nombre          VARCHAR(100) NOT NULL,
    tipo_lector     VARCHAR(20) CHECK (tipo_lector IN ('5300', 'zk4500')),
    token_agente    TEXT UNIQUE NOT NULL, -- credencial que usa el Agente de Checado local para autenticarse
    activo          BOOLEAN DEFAULT TRUE,
    creado_en       TIMESTAMP DEFAULT NOW()
);

-- Dispositivos vinculados (PIN y WebAuthn móvil). La huella de estación
-- física NO usa esta tabla, porque esa ya es anti-suplantación por sí
-- misma y vive en una estación compartida, no en un dispositivo personal.
CREATE TABLE IF NOT EXISTS dispositivos_vinculados (
    id                      SERIAL PRIMARY KEY,
    usuario_id              INTEGER REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo_vinculo            VARCHAR(20) CHECK (tipo_vinculo IN ('pin', 'webauthn_movil')),
    identificador_dispositivo TEXT NOT NULL,
    vinculado_en            TIMESTAMP DEFAULT NOW(),
    vinculado_por           INTEGER REFERENCES usuarios(id),
    activo                  BOOLEAN DEFAULT TRUE,
    desvinculado_en         TIMESTAMP,
    desvinculado_por        INTEGER REFERENCES usuarios(id)
);

-- Un mismo dispositivo no puede estar vinculado activo a dos usuarios
-- distintos para el mismo tipo de vínculo al mismo tiempo (evita que
-- Manuel use el equipo ya vinculado de Luis, y viceversa).
CREATE UNIQUE INDEX IF NOT EXISTS idx_dispositivo_unico_activo
    ON dispositivos_vinculados (tipo_vinculo, identificador_dispositivo)
    WHERE activo = TRUE;

-- El registro final de cada checado.
CREATE TABLE IF NOT EXISTS asistencias (
    id                      SERIAL PRIMARY KEY,
    usuario_id              INTEGER REFERENCES usuarios(id),
    sucursal_id             INTEGER REFERENCES sucursales(id),

    tipo_checado            VARCHAR(20) NOT NULL, -- 'entrada' | 'salida' (futuro: comida_inicio/fin)
    metodo_usado            VARCHAR(20) NOT NULL, -- 'huella_estacion' | 'pin' | 'webauthn_movil'

    estacion_id             INTEGER REFERENCES estaciones_checado(id),
    dispositivo_id          INTEGER REFERENCES dispositivos_vinculados(id),

    latitud                 NUMERIC(10,7),
    longitud                NUMERIC(10,7),
    ip_detectada            VARCHAR(45),
    validacion_ubicacion_ok BOOLEAN DEFAULT FALSE,

    salida_olvidada         BOOLEAN DEFAULT FALSE,
    corregido_por           INTEGER REFERENCES usuarios(id),
    corregido_en            TIMESTAMP,
    nota_correccion         TEXT,

    fecha_hora              TIMESTAMP NOT NULL DEFAULT NOW(),
    creado_en               TIMESTAMP DEFAULT NOW()
);

-- Config default por sucursal ya existente (si faltara alguna al correr este bloque)
INSERT INTO configuracion_asistencia (sucursal_id)
SELECT id FROM sucursales
WHERE id NOT IN (SELECT sucursal_id FROM configuracion_asistencia WHERE sucursal_id IS NOT NULL);

-- =========================================================
-- A partir de aquí, cada vez que pidamos una tabla nueva,
-- un campo nuevo o un dato por default, se agrega DEBAJO
-- de esta línea, nunca se borra lo de arriba.
-- =========================================================

-- =====================================================================
-- BLOQUE 11: CLIENTES, CATÁLOGO (SERVICIOS/PRODUCTOS), AGENDA (CITAS)
-- Y PEDIDOS DE PRODUCTO. Todo idempotente (IF NOT EXISTS / ON CONFLICT).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 11.1 CLIENTES (login propio, separado de "usuarios" -empleados-)
-- El teléfono es único aquí Y se valida cruzado contra "usuarios" en el
-- backend (clientes.service.js), nunca a nivel de constraint de BD
-- porque son tablas distintas.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clientes (
    id              SERIAL PRIMARY KEY,
    nombre          VARCHAR(150) NOT NULL,
    telefono        VARCHAR(20)  NOT NULL UNIQUE,
    correo          VARCHAR(150),
    password_hash   VARCHAR(255) NOT NULL,
    fecha_nacimiento DATE,
    puntos          INTEGER NOT NULL DEFAULT 0,
    activo          BOOLEAN NOT NULL DEFAULT true,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 11.2 SERVICIOS (catálogo de la barbería). sucursal_id = NULL significa
-- "disponible en TODAS las sucursales" (regla confirmada por el usuario
-- para no duplicar catálogo).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS servicios (
    id                SERIAL PRIMARY KEY,
    sucursal_id       INTEGER REFERENCES sucursales(id) ON DELETE CASCADE,
    nombre            VARCHAR(150) NOT NULL,
    descripcion       TEXT,
    precio            NUMERIC(10,2) NOT NULL DEFAULT 0,
    duracion_minutos  INTEGER NOT NULL DEFAULT 30,
    imagen_url        TEXT,
    activo            BOOLEAN NOT NULL DEFAULT true,
    created_at        TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_servicios_sucursal ON servicios(sucursal_id);

-- ---------------------------------------------------------------------
-- 11.3 PRODUCTOS (venta en sucursal). Mismo criterio de sucursal_id NULL
-- = todas las sucursales.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS productos (
    id            SERIAL PRIMARY KEY,
    sucursal_id   INTEGER REFERENCES sucursales(id) ON DELETE CASCADE,
    nombre        VARCHAR(150) NOT NULL,
    descripcion   TEXT,
    precio        NUMERIC(10,2) NOT NULL DEFAULT 0,
    stock         INTEGER NOT NULL DEFAULT 0,
    imagen_url    TEXT,
    activo        BOOLEAN NOT NULL DEFAULT true,
    created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_productos_sucursal ON productos(sucursal_id);

-- ---------------------------------------------------------------------
-- 11.4 CITAS (agenda). creado_por_usuario_id permite que un admin/gerente
-- /jefe agende en nombre de un cliente propio desde el panel administrativo.
-- fecha_hora_fin se calcula en el backend (servicio.duracion_minutos),
-- nunca se infiere en BD.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS citas (
    id                     SERIAL PRIMARY KEY,
    sucursal_id            INTEGER NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    cliente_id             INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    barbero_id             INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    servicio_id            INTEGER NOT NULL REFERENCES servicios(id) ON DELETE RESTRICT,
    fecha_hora_inicio      TIMESTAMP NOT NULL,
    fecha_hora_fin         TIMESTAMP NOT NULL,
    estado                 VARCHAR(20) NOT NULL DEFAULT 'pendiente'
                           CHECK (estado IN ('pendiente','confirmada','completada','cancelada')),
    creado_por_usuario_id  INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    notas                  TEXT,
    created_at             TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_citas_barbero_fecha ON citas(barbero_id, fecha_hora_inicio);
CREATE INDEX IF NOT EXISTS idx_citas_cliente ON citas(cliente_id);
CREATE INDEX IF NOT EXISTS idx_citas_sucursal ON citas(sucursal_id);

-- ---------------------------------------------------------------------
-- 11.5 PEDIDOS (header) y PEDIDOS_DETALLE (líneas) — venta de productos
-- desde el carrito del cliente. Nace 'pendiente', el admin/gerente/jefe
-- en sucursal lo marca como 'entregado' al cobrar/entregar en persona.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedidos (
    id                     SERIAL PRIMARY KEY,
    sucursal_id            INTEGER NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    cliente_id             INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
    estado                 VARCHAR(20) NOT NULL DEFAULT 'pendiente'
                           CHECK (estado IN ('pendiente','entregado','cancelado')),
    total                  NUMERIC(10,2) NOT NULL DEFAULT 0,
    creado_por_usuario_id  INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    created_at             TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pedidos_detalle (
    id               SERIAL PRIMARY KEY,
    pedido_id        INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    producto_id      INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    cantidad         INTEGER NOT NULL DEFAULT 1,
    precio_unitario  NUMERIC(10,2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_pedidos_sucursal_estado ON pedidos(sucursal_id, estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_detalle_pedido ON pedidos_detalle(pedido_id);

-- ---------------------------------------------------------------------
-- 11.6 Semáforo manual de disponibilidad del barbero (nunca se infiere
-- automáticamente, igual que el resto del sistema de checado).
-- ---------------------------------------------------------------------
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS disponible BOOLEAN NOT NULL DEFAULT true;

-- =====================================================================
-- BLOQUE 12: PARCHE DE SEGURIDAD PARA LA TABLA "clientes".
-- Por si la tabla ya existía con una estructura distinta antes del
-- bloque 11, forzamos que tenga TODAS las columnas necesarias.
-- 100% idempotente: si la columna ya existe, no hace nada.
-- =====================================================================
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS correo VARCHAR(150);
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS fecha_nacimiento DATE;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS puntos INTEGER NOT NULL DEFAULT 0;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE clientes ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW();

-- =====================================================================
-- BLOQUE 13: BLOQUEOS MANUALES DE AGENDA
-- Permite que un atendiente (barbero/jefe/gerente/admin) marque un
-- rango de tiempo como "ocupado" sin que exista una cita formal
-- (ej. atendió un cliente que llegó sin cita, o un pendiente personal).
-- =====================================================================
CREATE TABLE IF NOT EXISTS bloqueos_agenda (
    id                SERIAL PRIMARY KEY,
    sucursal_id       INTEGER NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    usuario_id        INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    fecha_hora_inicio TIMESTAMP NOT NULL,
    fecha_hora_fin    TIMESTAMP NOT NULL,
    motivo            VARCHAR(150),
    created_at        TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bloqueos_usuario_fecha ON bloqueos_agenda(usuario_id, fecha_hora_inicio);

-- =====================================================================
-- BLOQUE 14: MULTI-TENANT (EMPRESAS) — empresa_id en TODAS las tablas
-- operativas. "roles" se queda GLOBAL del sistema (catálogo conceptual
-- compartido: adminglobal/admin/gerente/jefe/barbero), nunca por empresa.
-- Todo idempotente: si ya corrió antes, no rompe nada.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 14.1 TABLA EMPRESAS (el "tenant" real del sistema)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS empresas (
    id          SERIAL PRIMARY KEY,
    slug        VARCHAR(50) UNIQUE NOT NULL,
    nombre      VARCHAR(150) NOT NULL,
    activo      BOOLEAN NOT NULL DEFAULT true,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Sembramos la primera empresa real: Bragga Barber.
-- ON CONFLICT evita duplicarla si este bloque se vuelve a correr.
INSERT INTO empresas (slug, nombre)
VALUES ('braggabarber', 'Bragga Barber')
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------
-- 14.2 AGREGAR empresa_id A TODAS LAS TABLAS OPERATIVAS
-- (roles queda fuera INTENCIONALMENTE: es catálogo global del sistema)
-- ---------------------------------------------------------------------
ALTER TABLE usuarios                 ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE sucursales               ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE configuracion            ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE horarios_empleados       ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE clientes                 ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);

ALTER TABLE configuracion_asistencia ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE estaciones_checado       ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE dispositivos_vinculados  ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE asistencias              ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);

ALTER TABLE servicios                ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE productos                ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE citas                    ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE pedidos                  ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE pedidos_detalle          ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);
ALTER TABLE bloqueos_agenda          ADD COLUMN IF NOT EXISTS empresa_id INTEGER REFERENCES empresas(id);

-- ---------------------------------------------------------------------
-- 14.3 BACKFILL: asignar la empresa_id de Bragga Barber a TODAS las
-- filas que ya existían (hoy solo hay 1 empresa, así que es seguro
-- aplicar esto a ciegas con WHERE empresa_id IS NULL en cada tabla).
-- ---------------------------------------------------------------------
DO $$
DECLARE
  id_bragga INTEGER;
BEGIN
  SELECT id INTO id_bragga FROM empresas WHERE slug = 'braggabarber';

  UPDATE usuarios                 SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE sucursales               SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE configuracion             SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE horarios_empleados       SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE clientes                 SET empresa_id = id_bragga WHERE empresa_id IS NULL;

  UPDATE configuracion_asistencia SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE estaciones_checado       SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE dispositivos_vinculados  SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE asistencias              SET empresa_id = id_bragga WHERE empresa_id IS NULL;

  UPDATE servicios                SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE productos                SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE citas                    SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE pedidos                  SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE pedidos_detalle          SET empresa_id = id_bragga WHERE empresa_id IS NULL;
  UPDATE bloqueos_agenda          SET empresa_id = id_bragga WHERE empresa_id IS NULL;
END $$;

-- ---------------------------------------------------------------------
-- 14.4 RESTRICCIONES UNIQUE: de globales a compuestas con empresa_id.
-- Se eliminan las UNIQUE viejas (si existen con su nombre por defecto
-- de Postgres) y se crean las nuevas compuestas.
-- ---------------------------------------------------------------------

-- usuarios.telefono: hoy es UNIQUE global (ver Bloque 4). Pasa a
-- UNIQUE(telefono, empresa_id).
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_telefono_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_telefono_empresa
    ON usuarios (telefono, empresa_id);

-- usuarios.usuario_login: hoy es UNIQUE global. Pasa a compuesta.
ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_usuario_login_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_login_empresa
    ON usuarios (usuario_login, empresa_id);

-- clientes.telefono: hoy es UNIQUE global. Pasa a compuesta.
ALTER TABLE clientes DROP CONSTRAINT IF EXISTS clientes_telefono_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_clientes_telefono_empresa
    ON clientes (telefono, empresa_id);


-- =====================================================================
-- BLOQUE 15: PARCHE — dispositivos_vinculados.idx_dispositivo_unico_activo
-- se nos pasó en la ronda de conversión de UNIQUE globales a compuestas.
-- Un dispositivo físico vinculado en la Empresa A NO debe bloquear que
-- ese mismo dispositivo se use en la Empresa B (son negocios distintos).
-- =====================================================================
DROP INDEX IF EXISTS idx_dispositivo_unico_activo;

CREATE UNIQUE INDEX IF NOT EXISTS idx_dispositivo_unico_activo_empresa
    ON dispositivos_vinculados (tipo_vinculo, identificador_dispositivo, empresa_id)
    WHERE activo = TRUE;

-- =====================================================================
-- BLOQUE 16: CREDENCIALES ENCRIPTADAS POR EMPRESA
-- Tabla genérica para cualquier proveedor externo (Cloudinary, VAPID
-- Push, WhatsApp Meta Cloud API, y futuros). El valor real NUNCA se
-- guarda en texto plano, siempre cifrado con AES-256-GCM usando una
-- master key que vive SOLO en el .env del backend (CREDENCIALES_MASTER_KEY).
-- Solo adminglobal de cada empresa puede leer/escribir esta tabla.
-- =====================================================================
CREATE TABLE IF NOT EXISTS credenciales_empresa (
    id              SERIAL PRIMARY KEY,
    empresa_id      INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    proveedor       VARCHAR(50) NOT NULL,   -- 'cloudinary' | 'push_vapid' | 'whatsapp_meta'
    clave           VARCHAR(100) NOT NULL,  -- 'cloud_name' | 'api_key' | 'public_key' | 'access_token' ...
    valor_cifrado   TEXT NOT NULL,          -- dato real cifrado (AES-256-GCM)
    iv              VARCHAR(32) NOT NULL,   -- vector de inicialización (hex)
    auth_tag        VARCHAR(32) NOT NULL,   -- tag de autenticación GCM (hex)
    actualizado_en  TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE(empresa_id, proveedor, clave)
);

CREATE INDEX IF NOT EXISTS idx_credenciales_empresa_proveedor
    ON credenciales_empresa(empresa_id, proveedor);

-- =====================================================================
-- BLOQUE 17: ZONA HORARIA, REPROGRAMACIÓN DE CITAS Y WHATSAPP (Baileys)
-- =====================================================================

-- 17.1 Zona horaria: obligatoria por empresa, opcional por sucursal
-- (NULL en sucursal = hereda la de la empresa).
ALTER TABLE empresas   ADD COLUMN IF NOT EXISTS zona_horaria VARCHAR(60) NOT NULL DEFAULT 'America/Mazatlan';
ALTER TABLE sucursales ADD COLUMN IF NOT EXISTS zona_horaria VARCHAR(60);

-- 17.2 Citas: control de recordatorio y de reprogramaciones.
-- fecha_hora_inicio/fin siguen siendo "hora local de la sucursal".
ALTER TABLE citas ADD COLUMN IF NOT EXISTS recordatorio_enviado_en TIMESTAMP;
ALTER TABLE citas ADD COLUMN IF NOT EXISTS reprogramada_en TIMESTAMP;
ALTER TABLE citas ADD COLUMN IF NOT EXISTS reprogramaciones INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_citas_empresa_sucursal_fecha
    ON citas(empresa_id, sucursal_id, fecha_hora_inicio);

CREATE INDEX IF NOT EXISTS idx_citas_recordatorio_pendiente
    ON citas(empresa_id, sucursal_id, fecha_hora_inicio)
    WHERE recordatorio_enviado_en IS NULL AND estado IN ('pendiente', 'confirmada');

-- 17.3 Sesión de WhatsApp (llaves de Baileys) cifrada con AES-256-GCM.
-- clave_sesion: 'empresa_1' o 'empresa_1_sucursal_3'.
CREATE TABLE IF NOT EXISTS whatsapp_sesiones (
    id              SERIAL PRIMARY KEY,
    empresa_id      INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    sucursal_id     INTEGER REFERENCES sucursales(id) ON DELETE CASCADE,
    clave_sesion    VARCHAR(60)  NOT NULL,
    tipo_dato       VARCHAR(255) NOT NULL,
    valor_cifrado   TEXT NOT NULL,
    iv              VARCHAR(64) NOT NULL,
    auth_tag        VARCHAR(64) NOT NULL,
    actualizado_en  TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (empresa_id, clave_sesion, tipo_dato)
);

CREATE INDEX IF NOT EXISTS idx_wa_sesiones_empresa ON whatsapp_sesiones(empresa_id, clave_sesion);

-- 17.4 Estado de cada conexión (para restaurar al reiniciar el servidor).
CREATE TABLE IF NOT EXISTS whatsapp_conexiones (
    id              SERIAL PRIMARY KEY,
    empresa_id      INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    sucursal_id     INTEGER REFERENCES sucursales(id) ON DELETE CASCADE,
    clave_sesion    VARCHAR(60) NOT NULL,
    estado          VARCHAR(20) NOT NULL DEFAULT 'desconectado',
    numero          VARCHAR(20),
    vinculado       BOOLEAN NOT NULL DEFAULT FALSE,
    ultimo_error    TEXT,
    actualizado_en  TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (empresa_id, clave_sesion)
);

-- 17.5 Configuración de avisos. Fila con sucursal_id NULL = empresa.
-- En la fila de sucursal, cualquier columna NULL = hereda de la empresa.
CREATE TABLE IF NOT EXISTS whatsapp_config (
    id                    SERIAL PRIMARY KEY,
    empresa_id            INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    sucursal_id           INTEGER REFERENCES sucursales(id) ON DELETE CASCADE,
    activo                BOOLEAN,
    lada                  VARCHAR(5),
    recordatorio_minutos  INTEGER,
    eventos               JSONB,
    destinatarios         JSONB,
    plantillas            JSONB,
    actualizado_en        TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wa_config_empresa
    ON whatsapp_config(empresa_id) WHERE sucursal_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_wa_config_sucursal
    ON whatsapp_config(empresa_id, sucursal_id) WHERE sucursal_id IS NOT NULL;

-- 17.6 Bitácora de envíos (teléfono enmascarado).
CREATE TABLE IF NOT EXISTS whatsapp_envios (
    id            SERIAL PRIMARY KEY,
    empresa_id    INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    sucursal_id   INTEGER REFERENCES sucursales(id) ON DELETE SET NULL,
    cita_id       INTEGER REFERENCES citas(id) ON DELETE SET NULL,
    evento        VARCHAR(30) NOT NULL,
    destinatario  VARCHAR(20) NOT NULL,
    telefono      VARCHAR(20),
    estado        VARCHAR(20) NOT NULL,
    error         TEXT,
    creado_en     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wa_envios_empresa_fecha ON whatsapp_envios(empresa_id, creado_en DESC);