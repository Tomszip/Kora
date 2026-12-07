// Dashboard: los números, la actividad reciente y los últimos archivos del usuario logueado.
// Todo filtra por usuarioId = req.usuario.id: cada uno ve su propia cartera.
//
// Diferencia con PW1: metricas.php devolvía textos listos para mostrar ("1.284", "hace 5 minutos",
// "+3 este mes", "bi-people-fill"). Acá se devuelven datos crudos (números y fechas) y React decide
// cómo mostrarlos. Así la misma API sirve para cualquier pantalla, y el formato (idioma, separador
// de miles, íconos) queda en un solo lado: el frontend.
const fs = require('fs/promises');
const { Op } = require('sequelize');
const { Cliente, Conversacion, Mensaje, Contenido, ContenidoCompartido, Usuario } = require('../models');
const { hoyEnArgentina } = require('../utils/validacion');
const { extensionDe, rutaCompleta } = require('../utils/archivos');

const CANTIDAD_ACTIVIDAD = 6;
const CANTIDAD_ARCHIVOS = 5;

// Comienzo del mes actual en hora argentina ("2026-12-01T00:00:00-03:00"). Se calcula acá y no
// con MONTH(CURDATE()) de MySQL para no depender de la zona horaria configurada en el servidor.
function inicioDelMes() {
  return new Date(`${hoyEnArgentina().slice(0, 7)}-01T00:00:00-03:00`);
}

// Tamaño en bytes del archivo en disco; null si ya no está (mejor null que un número inventado).
async function tamanioDe(rutaArchivo) {
  try {
    return (await fs.stat(rutaCompleta(rutaArchivo))).size;
  } catch {
    return null;
  }
}

async function contarMetricas(usuarioId) {
  const propio = { usuarioId };
  const contenidoVisible = { ...propio, estado: 'visible' };

  // Promise.all lanza todas las consultas a la vez y espera a que terminen todas. Con await una por
  // una, cada consulta esperaría a la anterior sin necesidad: ninguna depende de otra.
  const [
    clientesTotal, clientesMes, clientesActivos,
    conversacionesTotal, conversacionesAbiertas,
    contenidosTotal, contenidosTexto,
    compartidosConmigo, mensajes,
  ] = await Promise.all([
    Cliente.count({ where: propio }),
    Cliente.count({ where: { ...propio, fechaCreacion: { [Op.gte]: inicioDelMes() } } }),
    Cliente.count({ where: { ...propio, estado: 'activo' } }),
    Conversacion.count({ where: propio }),
    Conversacion.count({ where: { ...propio, estado: { [Op.ne]: 'cerrado' } } }),
    // Solo los visibles: los que el admin ocultó tampoco aparecen en "Mis contenidos".
    Contenido.count({ where: contenidoVisible }),
    Contenido.count({ where: { ...contenidoVisible, tipo: 'texto' } }),
    // Para contar con condiciones de otra tabla se usa include: se traduce a un INNER JOIN.
    ContenidoCompartido.count({
      where: { usuarioId },
      include: [{ model: Contenido, as: 'contenido', where: { estado: 'visible' }, attributes: [] }],
    }),
    Mensaje.count({
      include: [{ model: Conversacion, as: 'conversacion', where: propio, attributes: [] }],
    }),
  ]);

  return {
    clientes: { total: clientesTotal, esteMes: clientesMes, activos: clientesActivos },
    conversaciones: {
      total: conversacionesTotal,
      abiertas: conversacionesAbiertas,
      cerradas: conversacionesTotal - conversacionesAbiertas,
    },
    contenidos: { total: contenidosTotal, textos: contenidosTexto, archivos: contenidosTotal - contenidosTexto },
    compartidosConmigo,
    mensajes,
  };
}

// Junta cuatro tipos de evento (cliente nuevo, conversación abierta, contenido subido, contenido
// recibido), cada uno con sus últimos 6, y se queda con los 6 más recientes de todos.
async function armarActividad(usuarioId) {
  const recientes = { order: [['fechaCreacion', 'DESC'], ['id', 'DESC']], limit: CANTIDAD_ACTIVIDAD };

  const [clientes, conversaciones, contenidos, recibidos] = await Promise.all([
    Cliente.findAll({ where: { usuarioId }, attributes: ['id', 'nombre', 'empresa', 'fechaCreacion'], ...recientes }),
    Conversacion.findAll({
      where: { usuarioId },
      attributes: ['id', 'fechaCreacion'],
      include: [{ model: Cliente, as: 'cliente', attributes: ['nombre'] }],
      ...recientes,
    }),
    Contenido.findAll({
      where: { usuarioId, estado: 'visible' },
      attributes: ['id', 'titulo', 'tipo', 'fechaCreacion'],
      ...recientes,
    }),
    // include anidado: compartido → contenido → autor del contenido (dos JOIN).
    ContenidoCompartido.findAll({
      where: { usuarioId },
      attributes: ['fechaCompartido'],
      include: [{
        model: Contenido,
        as: 'contenido',
        where: { estado: 'visible' },
        attributes: ['id', 'titulo'],
        include: [{ model: Usuario, as: 'autor', attributes: ['nombre'] }],
      }],
      order: [['fechaCompartido', 'DESC']],
      limit: CANTIDAD_ACTIVIDAD,
    }),
  ]);

  const eventos = [
    ...clientes.map((c) => ({ tipo: 'cliente', id: c.id, titulo: c.nombre, detalle: c.empresa, fecha: c.fechaCreacion })),
    ...conversaciones.map((c) => ({ tipo: 'conversacion', id: c.id, titulo: c.cliente.nombre, detalle: null, fecha: c.fechaCreacion })),
    ...contenidos.map((c) => ({ tipo: 'contenido', id: c.id, titulo: c.titulo, detalle: c.tipo, fecha: c.fechaCreacion })),
    ...recibidos.map((r) => ({
      tipo: 'compartido',
      id: r.contenido.id,
      titulo: r.contenido.titulo,
      detalle: r.contenido.autor.nombre,
      fecha: r.fechaCompartido,
    })),
  ];

  // Las fechas son objetos Date: restarlas da la diferencia en milisegundos.
  eventos.sort((a, b) => b.fecha - a.fecha);
  return eventos.slice(0, CANTIDAD_ACTIVIDAD);
}

// Últimas imágenes y archivos subidos (los de solo texto no tienen nada para descargar).
async function ultimosArchivos(usuarioId) {
  const contenidos = await Contenido.findAll({
    where: { usuarioId, estado: 'visible', rutaArchivo: { [Op.ne]: null } },
    order: [['fechaCreacion', 'DESC'], ['id', 'DESC']],
    limit: CANTIDAD_ARCHIVOS,
  });
  return Promise.all(
    contenidos.map(async (c) => ({
      id: c.id,
      titulo: c.titulo,
      tipo: c.tipo,
      extension: extensionDe(c.rutaArchivo),
      tamanio: await tamanioDe(c.rutaArchivo),
      fechaCreacion: c.fechaCreacion,
      // Igual que en contenidos: nunca la ruta interna, solo el endpoint que controla permisos.
      archivoUrl: `/api/contenidos/${c.id}/archivo`,
    }))
  );
}

// GET /api/dashboard
async function obtener(req, res) {
  const usuarioId = req.usuario.id;
  const [metricas, actividad, archivos] = await Promise.all([
    contarMetricas(usuarioId),
    armarActividad(usuarioId),
    ultimosArchivos(usuarioId),
  ]);
  res.json({ metricas, actividad, archivos });
}

module.exports = { obtener };
