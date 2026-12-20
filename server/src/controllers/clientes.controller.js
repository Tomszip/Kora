// CRUD de clientes. Cada usuario ve y toca solo sus propios clientes: todas las consultas filtran
// por usuarioId = req.usuario.id, que viene del token y no de lo que mande el frontend.
const { Op } = require('sequelize');
const ErrorHttp = require('../utils/ErrorHttp');
const { Cliente } = require('../models');

// La API devuelve datos crudos (estado "activo", fecha "2026-11-12", número 125000) y el
// frontend decide cómo mostrarlos. En PW1 el backend devolvía cada dato dos veces, formateado
// y crudo ("$125.000" y 125000), porque las pantallas ya estaban armadas así; en una API REST
// el formato de pantalla es responsabilidad del cliente.
function clientePublico(cliente) {
  return {
    id: cliente.id,
    nombre: cliente.nombre,
    email: cliente.email,
    telefono: cliente.telefono,
    empresa: cliente.empresa,
    ubicacion: cliente.ubicacion,
    estado: cliente.estado,
    ultimoContacto: cliente.ultimoContacto,
    // Sequelize devuelve los DECIMAL como texto ("125000.00") para no perder precisión.
    valorNegocios: cliente.valorNegocios === null ? null : Number(cliente.valorNegocios),
    fechaCreacion: cliente.fechaCreacion,
  };
}

// Busca un cliente que además sea del usuario. Si existe pero es de otro, responde lo mismo que
// si no existiera (404 y no 403): así nadie puede averiguar qué ids existen probando números.
async function buscarClientePropio(id, usuarioId) {
  const cliente = await Cliente.findOne({ where: { id, usuarioId } });
  if (!cliente) {
    throw new ErrorHttp(404, 'Cliente no encontrado.');
  }
  return cliente;
}

// Evita clientes duplicados: el email no se puede repetir dentro de la cartera de un mismo usuario
// (dos usuarios distintos sí pueden tener al mismo cliente, porque cada cartera es independiente).
// Se usa el email y no el nombre porque dos personas pueden llamarse igual, y el teléfono puede
// ser el conmutador de una empresa. MySQL compara sin distinguir mayúsculas (collation _ci), así
// que "Ana@Empresa.com" y "ana@empresa.com" cuentan como el mismo. Al editar se excluye al propio
// cliente, para poder guardarlo sin cambiar el email.
async function verificarEmailLibre(email, usuarioId, idPropio = null) {
  const where = { email, usuarioId };
  if (idPropio) where.id = { [Op.ne]: idPropio };
  const otro = await Cliente.findOne({ where, attributes: ['id', 'nombre'] });
  if (otro) {
    // 409 Conflict: los datos están bien, pero chocan con un cliente que ya existe.
    throw new ErrorHttp(409, `Ya tenés un cliente con ese email (${otro.nombre}).`);
  }
}

// GET /api/clientes
async function listar(req, res) {
  const clientes = await Cliente.findAll({
    where: { usuarioId: req.usuario.id },
    // El id desempata a los cargados en el mismo segundo.
    order: [['fechaCreacion', 'DESC'], ['id', 'DESC']],
  });
  res.json(clientes.map(clientePublico));
}

// GET /api/clientes/:id
async function obtener(req, res) {
  const cliente = await buscarClientePropio(req.id, req.usuario.id);
  res.json(clientePublico(cliente));
}

// POST /api/clientes
async function crear(req, res) {
  await verificarEmailLibre(req.datos.email, req.usuario.id);
  // El dueño sale del token: aunque el cuerpo traiga otro usuarioId, validarCliente no lo copia.
  const cliente = await Cliente.create({ ...req.datos, usuarioId: req.usuario.id });
  // 201 Created: el código HTTP que indica que se creó un recurso nuevo.
  res.status(201).json(clientePublico(cliente));
}

// PUT /api/clientes/:id
async function actualizar(req, res) {
  const cliente = await buscarClientePropio(req.id, req.usuario.id);
  await verificarEmailLibre(req.datos.email, req.usuario.id, cliente.id);
  // Buscar primero y actualizar la instancia resuelve lo que en PW1 necesitaba una consulta extra:
  // si no hay cambios, update() no falla y el cliente igual existe.
  await cliente.update(req.datos);
  res.json(clientePublico(cliente));
}

// DELETE /api/clientes/:id
async function eliminar(req, res) {
  const cliente = await buscarClientePropio(req.id, req.usuario.id);
  // Las conversaciones y mensajes del cliente se borran en cascada (onDelete en models/index.js).
  await cliente.destroy();
  // 204 No Content: salió bien y no hay nada que devolver.
  res.status(204).end();
}

module.exports = { listar, obtener, crear, actualizar, eliminar };
