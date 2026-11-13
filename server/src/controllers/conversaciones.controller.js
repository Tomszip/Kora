// Conversaciones con clientes y sus mensajes. Igual que en clientes, todo se filtra por
// usuarioId = req.usuario.id (del token): nadie ve ni escribe en conversaciones ajenas.
//
// Las conversaciones son de un solo lado: los clientes son fichas de contacto y no tienen cuenta
// para responder, así que todos los mensajes los escribe el usuario (esPropio = true).
const { literal } = require('sequelize');
const ErrorHttp = require('../utils/ErrorHttp');
const { texto } = require('../utils/validacion');
const { Conversacion, Cliente, Mensaje } = require('../models');

const ESTADOS = ['nuevo', 'en-curso', 'cerrado'];
const LARGO_MAXIMO_MENSAJE = 2000;

// Columnas calculadas para el listado: el texto del último mensaje y la fecha de la última
// actividad (la del último mensaje o, si todavía no hay, la de creación). Son subconsultas
// correlacionadas, igual que en el listar.php de PW1: una sola consulta trae todo, en vez de una
// consulta extra por conversación. literal() mete SQL tal cual, por eso acá no va NINGÚN dato
// del usuario: solo nombres de tablas y columnas fijos. `conversaciones` es el alias que
// Sequelize le da a la tabla principal (el nombre del modelo).
const ULTIMO_MENSAJE = literal(
  '(SELECT m.texto FROM mensajes m WHERE m.conversacion_id = `conversaciones`.`id` ' +
    'ORDER BY m.fecha_creacion DESC, m.id DESC LIMIT 1)'
);
const ULTIMA_ACTIVIDAD = literal(
  'COALESCE((SELECT MAX(m.fecha_creacion) FROM mensajes m WHERE m.conversacion_id = `conversaciones`.`id`), ' +
    '`conversaciones`.`fecha_creacion`)'
);

const CONSULTA_RESUMEN = {
  attributes: ['id', 'estado', 'fechaCreacion', [ULTIMO_MENSAJE, 'ultimoMensaje'], [ULTIMA_ACTIVIDAD, 'ultimaActividad']],
  include: [{ model: Cliente, as: 'cliente', attributes: ['id', 'nombre', 'email', 'telefono', 'empresa'] }],
};

// Datos crudos, como en el resto de la API: la hora "14:05" o "ayer" la arma el frontend.
function conversacionPublica(conversacion) {
  const c = conversacion.cliente;
  return {
    id: conversacion.id,
    estado: conversacion.estado,
    fechaCreacion: conversacion.fechaCreacion,
    // Las columnas de literal() no son atributos del modelo: se leen con get().
    ultimoMensaje: conversacion.get('ultimoMensaje') ?? null,
    ultimaActividad: new Date(conversacion.get('ultimaActividad')),
    cliente: { id: c.id, nombre: c.nombre, email: c.email, telefono: c.telefono, empresa: c.empresa },
  };
}

function mensajePublico(mensaje) {
  return {
    id: mensaje.id,
    conversacionId: mensaje.conversacionId,
    texto: mensaje.texto,
    esPropio: mensaje.esPropio,
    fechaCreacion: mensaje.fechaCreacion,
  };
}

// Igual que con los clientes: si la conversación existe pero es de otro, 404 (no 403).
async function buscarConversacionPropia(id, usuarioId) {
  const conversacion = await Conversacion.findOne({ where: { id, usuarioId } });
  if (!conversacion) {
    throw new ErrorHttp(404, 'Conversación no encontrada.');
  }
  return conversacion;
}

async function resumen(id) {
  return conversacionPublica(await Conversacion.findByPk(id, CONSULTA_RESUMEN));
}

// GET /api/conversaciones
async function listar(req, res) {
  const conversaciones = await Conversacion.findAll({
    ...CONSULTA_RESUMEN,
    where: { usuarioId: req.usuario.id },
    // La de actividad más reciente arriba, como en cualquier app de mensajes.
    order: [[ULTIMA_ACTIVIDAD, 'DESC'], ['id', 'DESC']],
  });
  res.json(conversaciones.map(conversacionPublica));
}

// GET /api/conversaciones/:id
async function obtener(req, res) {
  await buscarConversacionPropia(req.id, req.usuario.id);
  res.json(await resumen(req.id));
}

// POST /api/conversaciones   { clienteId }
// Si ya hay conversación con ese cliente se devuelve esa (200); si no, se crea (201).
async function crear(req, res) {
  const valor = req.body?.clienteId;
  // Acepta 5 o "5", pero no "5abc", 0, -1, true ni [5].
  if (!['number', 'string'].includes(typeof valor) || !/^[1-9]\d*$/.test(String(valor))) {
    throw new ErrorHttp(400, 'Falta elegir el cliente.');
  }

  // El cliente tiene que ser del usuario: si no, no se puede abrir una conversación con él.
  const cliente = await Cliente.findOne({ where: { id: Number(valor), usuarioId: req.usuario.id } });
  if (!cliente) {
    throw new ErrorHttp(404, 'Cliente no encontrado.');
  }

  // findOrCreate = buscar y, si no está, insertar. Devuelve [instancia, creada].
  const [conversacion, creada] = await Conversacion.findOrCreate({
    where: { clienteId: cliente.id },
    defaults: { usuarioId: req.usuario.id, estado: 'nuevo' },
  });
  res.status(creada ? 201 : 200).json(await resumen(conversacion.id));
}

// PATCH /api/conversaciones/:id/estado   { estado }
// PATCH y no PUT: se cambia un solo campo, no se reemplaza la conversación entera.
async function cambiarEstado(req, res) {
  const estado = texto(req.body?.estado);
  if (!ESTADOS.includes(estado)) {
    throw new ErrorHttp(400, `El estado tiene que ser uno de: ${ESTADOS.join(', ')}.`);
  }
  const conversacion = await buscarConversacionPropia(req.id, req.usuario.id);
  await conversacion.update({ estado });
  res.json(await resumen(conversacion.id));
}

// GET /api/conversaciones/:id/mensajes
async function listarMensajes(req, res) {
  await buscarConversacionPropia(req.id, req.usuario.id);
  const mensajes = await Mensaje.findAll({
    where: { conversacionId: req.id },
    // Del más viejo al más nuevo, como se lee un chat.
    order: [['fechaCreacion', 'ASC'], ['id', 'ASC']],
  });
  res.json(mensajes.map(mensajePublico));
}

// POST /api/conversaciones/:id/mensajes   { texto }
async function enviarMensaje(req, res) {
  const contenido = texto(req.body?.texto);
  if (contenido === '') {
    throw new ErrorHttp(400, 'El mensaje no puede estar vacío.');
  }
  if (contenido.length > LARGO_MAXIMO_MENSAJE) {
    throw new ErrorHttp(400, `El mensaje no puede superar los ${LARGO_MAXIMO_MENSAJE} caracteres.`);
  }

  const conversacion = await buscarConversacionPropia(req.id, req.usuario.id);
  // 409 Conflict: el pedido está bien armado, pero choca con el estado actual del recurso.
  // (PW1 respondía 400, que significa "pedido mal armado", y acá no es el caso.)
  if (conversacion.estado === 'cerrado') {
    throw new ErrorHttp(409, 'No se pueden enviar mensajes a una conversación cerrada.');
  }

  const mensaje = await Mensaje.create({ conversacionId: conversacion.id, texto: contenido, esPropio: true });
  res.status(201).json(mensajePublico(mensaje));
}

module.exports = { listar, obtener, crear, cambiarEstado, listarMensajes, enviarMensaje };
