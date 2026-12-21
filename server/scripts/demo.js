// Uso: npm run demo
// Carga datos de demostración sobre una base ya instalada (npm run instalar), para mostrar el sitio
// con contenido: usuarios, clientes en todos los estados, conversaciones con mensajes, contenidos
// compartidos (la campana con número) y uno oculto para Moderación.
//
// Se puede correr varias veces: primero borra a los usuarios de demo anteriores (todos con email
// @kora.demo) y, por CASCADE, todo lo que era de ellos; después los vuelve a crear. Nunca toca al
// administrador ni a otras cuentas: solo les comparte un par de contenidos para que su campana
// también tenga algo.
const zlib = require('zlib');
const { Op } = require('sequelize');
const {
  sequelize, Usuario, Categoria, Cliente, Conversacion, Mensaje, Contenido, ContenidoCompartido, Configuracion,
} = require('../src/models');
const { hashear } = require('../src/utils/contrasena');
const { guardarArchivo, borrarArchivo } = require('../src/utils/archivos');

const DOMINIO = '@kora.demo';
const CONTRASENA = 'demo1234';

const DIA = 24 * 60 * 60 * 1000;
// Fecha relativa a hoy: hace(3, 10) = hace 3 días, a las 10 de la mañana (más o menos).
function hace(dias, hora = 10, minutos = 0) {
  const fecha = new Date(Date.now() - dias * DIA);
  fecha.setHours(hora, minutos, 0, 0);
  return fecha;
}
function soloDia(fecha) {
  return fecha.toISOString().slice(0, 10);
}

const USUARIOS = [
  { clave: 'lucia', nombre: 'Lucía Fernández', estado: 'activo', registro: 40, acceso: 0 },
  { clave: 'martin', nombre: 'Martín Gómez', estado: 'activo', registro: 32, acceso: 1 },
  { clave: 'valentina', nombre: 'Valentina Ruiz', estado: 'activo', registro: 20, acceso: 3 },
  { clave: 'diego', nombre: 'Diego Sosa', estado: 'inactivo', registro: 55, acceso: 30 },
];

// Clientes de cada usuario. "chat" son los mensajes: [esPropio, texto, días atrás, hora].
const CLIENTES = {
  lucia: [
    {
      nombre: 'Carolina Méndez', email: 'cmendez@distribuidoranorte.com', telefono: '+54 11 4567-1201',
      empresa: 'Distribuidora Norte', ubicacion: 'CABA', estado: 'activo', valor: 850000, creado: 35, contacto: 1,
      conversacion: 'en-curso',
      chat: [
        [false, 'Hola, ¿pudieron revisar el presupuesto que les pasé?', 3, 9],
        [true, 'Sí, Carolina. Estamos ajustando los precios de logística, mañana te lo mando.', 3, 11],
        [false, 'Perfecto, quedo atenta.', 3, 11],
        [true, 'Te adjunté la propuesta nueva en Mis Contenidos. Avisame si la podés ver.', 1, 16],
      ],
    },
    {
      nombre: 'Javier Ortiz', email: 'jortiz@ortizhnos.com.ar', telefono: '+54 351 422-8890',
      empresa: 'Ortiz Hnos.', ubicacion: 'Córdoba', estado: 'nuevo', valor: 120000, creado: 2, contacto: 2,
      conversacion: 'nuevo',
      chat: [[false, 'Buenas, me interesa conocer los planes para empresas chicas.', 2, 15]],
    },
    {
      nombre: 'Sofía Álvarez', email: 'salvarez@estudioalvarez.com', telefono: '+54 11 5022-3344',
      empresa: 'Estudio Álvarez', ubicacion: 'La Plata', estado: 'pendiente', valor: 340000, creado: 18, contacto: 9,
      conversacion: 'cerrado',
      chat: [
        [true, 'Sofía, te confirmo la reunión del jueves a las 10.', 12, 10],
        [false, 'Gracias. Llevo los números del trimestre.', 12, 12],
        [true, 'Quedó todo acordado. Cierro la conversación y seguimos por mail.', 9, 17],
      ],
    },
    {
      nombre: 'Ramiro Benítez', email: 'rbenitez@agroservicios.com', telefono: '+54 341 455-7781',
      empresa: 'Agroservicios del Litoral', ubicacion: 'Rosario', estado: 'inactivo', valor: 60000, creado: 38, contacto: 30,
    },
    {
      nombre: 'Paula Castro', email: 'pcastro@castrodiseno.com', telefono: '+54 11 6677-9900',
      empresa: 'Castro Diseño', ubicacion: 'CABA', estado: 'activo', valor: 1250000, creado: 6, contacto: 0,
      conversacion: 'en-curso',
      chat: [
        [false, '¿Pueden sumar dos licencias más al contrato?', 0, 9, 30],
        [true, 'Claro, Paula. Te preparo la adenda hoy mismo.', 0, 10, 15],
      ],
    },
  ],
  martin: [
    {
      nombre: 'Andrés Molina', email: 'amolina@molinalogistica.com', telefono: '+54 11 4433-2211',
      empresa: 'Molina Logística', ubicacion: 'Avellaneda', estado: 'activo', valor: 2100000, creado: 25, contacto: 2,
      conversacion: 'en-curso',
      chat: [
        [true, 'Andrés, ¿cómo vienen con la implementación?', 5, 10],
        [false, 'Bien, ya cargamos todos los depósitos. Falta capacitar al equipo.', 5, 13],
        [true, 'Coordinemos la capacitación para la semana que viene.', 2, 9],
      ],
    },
    {
      nombre: 'Florencia Paz', email: 'fpaz@pazconsultores.com', telefono: '+54 261 420-1188',
      empresa: 'Paz Consultores', ubicacion: 'Mendoza', estado: 'pendiente', valor: 450000, creado: 10, contacto: 4,
    },
    {
      nombre: 'Gustavo Herrera', email: 'gherrera@herreraautos.com', telefono: '+54 11 4789-5566',
      empresa: 'Herrera Automotores', ubicacion: 'San Isidro', estado: 'nuevo', valor: null, creado: 1, contacto: null,
      conversacion: 'nuevo',
      chat: [[false, 'Hola, vi la publicidad y quería más información.', 1, 18]],
    },
  ],
  valentina: [
    {
      nombre: 'Marcela Ríos', email: 'mrios@riosalimentos.com', telefono: '+54 381 430-2299',
      empresa: 'Ríos Alimentos', ubicacion: 'Tucumán', estado: 'activo', valor: 760000, creado: 15, contacto: 3,
      conversacion: 'en-curso',
      chat: [
        [false, '¿Cuándo llega la próxima factura?', 4, 11],
        [true, 'Sale el lunes, Marcela.', 4, 12],
      ],
    },
    {
      nombre: 'Tomás Aguirre', email: 'taguirre@aguirretech.io', telefono: '+54 11 3355-7799',
      empresa: 'Aguirre Tech', ubicacion: 'CABA', estado: 'nuevo', valor: 95000, creado: 3, contacto: 3,
    },
  ],
  diego: [
    {
      nombre: 'Laura Vega', email: 'lvega@vegaseguros.com', telefono: '+54 11 4000-1234',
      empresa: 'Vega Seguros', ubicacion: 'Quilmes', estado: 'inactivo', valor: 30000, creado: 50, contacto: 45,
    },
  ],
};

// Contenidos. "compartir" admite claves de usuarios de demo y "admin" (todos los administradores).
// leidoPor: destinatarios que ya lo abrieron (el resto suma a la campana).
const CONTENIDOS = [
  {
    autor: 'lucia', titulo: 'Propuesta comercial Distribuidora Norte', tipo: 'archivo', archivo: 'pdf',
    categoria: 0, creado: 1, texto: 'Versión 2 con los costos de logística actualizados.',
    compartir: ['martin', 'admin'], leidoPor: [],
  },
  {
    autor: 'lucia', titulo: 'Guion para la primera llamada', tipo: 'texto', categoria: 1, creado: 8,
    texto: '1. Presentarse y confirmar que es buen momento.\n2. Preguntar qué herramienta usan hoy.\n'
      + '3. Mostrar el dashboard y la cartera de clientes.\n4. Acordar una demo de 30 minutos.',
    compartir: ['martin', 'valentina'], leidoPor: ['valentina'],
  },
  {
    autor: 'martin', titulo: 'Logo de Molina Logística', tipo: 'imagen', archivo: 'png', categoria: 2, creado: 4,
    texto: 'Para usar en la presentación del cliente.', compartir: ['lucia'], leidoPor: [],
  },
  {
    autor: 'martin', titulo: 'Objetivos del trimestre', tipo: 'texto', categoria: 1, creado: 12,
    texto: 'Cerrar 5 clientes nuevos, pasar 3 pendientes a activos y bajar el tiempo de respuesta a menos de 24 h.',
    compartir: ['lucia', 'valentina', 'admin'], leidoPor: ['lucia'],
  },
  {
    autor: 'valentina', titulo: 'Checklist de alta de cliente', tipo: 'texto', categoria: 0, creado: 2,
    texto: '- Datos de contacto completos\n- Empresa y ubicación\n- Valor estimado del negocio\n- Primer mensaje registrado',
    compartir: ['lucia'], leidoPor: [],
  },
  {
    // Lo ocultó el admin: no lo ve nadie salvo en Moderación.
    autor: 'martin', titulo: 'Oferta 2x1 (sin aprobar)', tipo: 'texto', categoria: null, creado: 6,
    texto: 'Promoción que no fue autorizada por la empresa.', estado: 'oculto', compartir: ['lucia'], leidoPor: [],
  },
];

// Imagen PNG de 64×64 de un solo color, armada a mano (firma + IHDR + IDAT + IEND) para no
// depender de ninguna librería ni de un archivo binario en el repositorio.
function crearPng(rojo, verde, azul, lado = 64) {
  const tablaCrc = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buffer) => {
    let c = 0xffffffff;
    for (const byte of buffer) c = tablaCrc[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const bloque = (tipo, datos) => {
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    const tipoYDatos = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
    const suma = Buffer.alloc(4);
    suma.writeUInt32BE(crc(tipoYDatos));
    return Buffer.concat([largo, tipoYDatos, suma]);
  };
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(lado, 0);
  cabecera.writeUInt32BE(lado, 4);
  cabecera[8] = 8; // bits por canal
  cabecera[9] = 2; // RGB
  const fila = Buffer.concat([Buffer.from([0]), Buffer.from(Array(lado).fill([rojo, verde, azul]).flat())]);
  const pixeles = zlib.deflateSync(Buffer.concat(Array(lado).fill(fila)));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloque('IHDR', cabecera),
    bloque('IDAT', pixeles),
    bloque('IEND', Buffer.alloc(0)),
  ]);
}

// PDF mínimo válido de una página con una línea de texto.
function crearPdf(texto) {
  const flujo = `BT /F1 18 Tf 72 720 Td (${texto}) Tj ET`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const posiciones = objetos.map((objeto, i) => {
    const posicion = pdf.length;
    pdf += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
    return posicion;
  });
  const inicioXref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  pdf += posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

async function borrarDemoAnterior() {
  const anteriores = await Usuario.findAll({ where: { email: { [Op.like]: `%${DOMINIO}` } } });
  if (anteriores.length === 0) return 0;
  const ids = anteriores.map((u) => u.id);
  // Los archivos del disco no se borran por CASCADE: hay que borrarlos a mano antes.
  const conArchivo = await Contenido.findAll({ where: { usuarioId: ids }, attributes: ['rutaArchivo'] });
  for (const { rutaArchivo } of conArchivo) await borrarArchivo(rutaArchivo);
  await Usuario.destroy({ where: { id: ids } });
  return anteriores.length;
}

async function cargarDemo() {
  const configuracion = await Configuracion.findByPk(1);
  if (!configuracion || !configuracion.instalado) {
    throw new Error('El sitio no está instalado. Corré primero "npm run instalar".');
  }

  const borrados = await borrarDemoAnterior();
  if (borrados) console.log(`Se borraron ${borrados} usuarios de demo anteriores y todos sus datos.`);

  const hash = await hashear(CONTRASENA);
  const categorias = await Categoria.findAll({ order: [['id', 'ASC']] });
  const admins = await Usuario.findAll({ where: { rol: 'admin' } });
  const archivosCreados = [];

  try {
    await sequelize.transaction(async (transaction) => {
      const usuarios = {};
      for (const u of USUARIOS) {
        usuarios[u.clave] = await Usuario.create({
          nombre: u.nombre,
          email: `${u.clave}${DOMINIO}`,
          contrasena: hash,
          rol: 'usuario',
          estado: u.estado,
          fechaRegistro: hace(u.registro, 9),
          ultimoAcceso: hace(u.acceso, 8, 30),
        }, { transaction });
      }

      let cantidadClientes = 0;
      let cantidadMensajes = 0;
      for (const [clave, lista] of Object.entries(CLIENTES)) {
        for (const c of lista) {
          const cliente = await Cliente.create({
            usuarioId: usuarios[clave].id,
            nombre: c.nombre,
            email: c.email,
            telefono: c.telefono,
            empresa: c.empresa,
            ubicacion: c.ubicacion,
            estado: c.estado,
            valorNegocios: c.valor,
            ultimoContacto: c.contacto === null ? null : soloDia(hace(c.contacto, 12)),
            fechaCreacion: hace(c.creado, 10),
          }, { transaction });
          cantidadClientes += 1;
          if (!c.conversacion) continue;

          const primerMensaje = c.chat[0];
          const conversacion = await Conversacion.create({
            clienteId: cliente.id,
            usuarioId: usuarios[clave].id,
            estado: c.conversacion,
            fechaCreacion: hace(primerMensaje[2], primerMensaje[3] - 1),
          }, { transaction });
          await Mensaje.bulkCreate(c.chat.map(([esPropio, texto, dias, hora, minutos = 0]) => ({
            conversacionId: conversacion.id,
            esPropio,
            texto,
            fechaCreacion: hace(dias, hora, minutos),
          })), { transaction });
          cantidadMensajes += c.chat.length;
        }
      }

      let cantidadCompartidos = 0;
      for (const c of CONTENIDOS) {
        let rutaArchivo = null;
        if (c.archivo === 'png') rutaArchivo = await guardarArchivo(crearPng(214, 40, 57), 'png');
        if (c.archivo === 'pdf') rutaArchivo = await guardarArchivo(crearPdf(c.titulo.normalize('NFD').replace(/[^\x20-\x7e]/g, '')), 'pdf');
        if (rutaArchivo) archivosCreados.push(rutaArchivo);

        const fecha = hace(c.creado, 14);
        const contenido = await Contenido.create({
          usuarioId: usuarios[c.autor].id,
          categoriaId: c.categoria === null ? null : categorias[c.categoria]?.id ?? null,
          titulo: c.titulo,
          texto: c.texto,
          tipo: c.tipo,
          rutaArchivo,
          estado: c.estado || 'visible',
          fechaCreacion: fecha,
        }, { transaction });

        const destinatarios = c.compartir.flatMap((clave) => (clave === 'admin'
          ? admins.map((a) => ({ id: a.id, leido: false }))
          : [{ id: usuarios[clave].id, leido: c.leidoPor.includes(clave) }]));
        await ContenidoCompartido.bulkCreate(destinatarios.map(({ id, leido }) => ({
          contenidoId: contenido.id,
          usuarioId: id,
          leido,
          fechaCompartido: new Date(fecha.getTime() + 60 * 60 * 1000),
        })), { transaction });
        cantidadCompartidos += destinatarios.length;
      }

      console.log(`Listo: ${USUARIOS.length} usuarios, ${cantidadClientes} clientes, `
        + `${cantidadMensajes} mensajes, ${CONTENIDOS.length} contenidos y ${cantidadCompartidos} compartidos.`);
    });
  } catch (error) {
    // La transacción deshizo la base; los archivos del disco hay que borrarlos a mano.
    for (const ruta of archivosCreados) await borrarArchivo(ruta);
    throw error;
  }

  console.log(`\nCuentas de demo (contraseña para todas: ${CONTRASENA}):`);
  for (const u of USUARIOS) {
    console.log(`  ${(u.clave + DOMINIO).padEnd(22)} ${u.nombre}${u.estado === 'inactivo' ? ' (inactivo: no puede entrar)' : ''}`);
  }
}

cargarDemo()
  .catch((error) => {
    console.error('No se pudieron cargar los datos de demo:',
      error.message || error.code || error.parent?.code || error.name);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
