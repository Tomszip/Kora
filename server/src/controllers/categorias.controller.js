// Categorías de contenido. Listar: cualquier usuario logueado (la usa el selector al subir un
// contenido). Crear, editar y borrar: solo el admin.
const { Op, literal } = require('sequelize');
const ErrorHttp = require('../utils/ErrorHttp');
const { Categoria } = require('../models');
const { texto, textoOpcional } = require('../utils/validacion');

// Cuántos contenidos usan cada categoría: el admin lo ve antes de borrar una.
const CANTIDAD_CONTENIDOS = literal(
  '(SELECT COUNT(*) FROM contenidos c WHERE c.categoria_id = `categorias`.`id`)'
);

function categoriaPublica(categoria) {
  return {
    id: categoria.id,
    nombre: categoria.nombre,
    descripcion: categoria.descripcion,
    cantidadContenidos: Number(categoria.get('cantidadContenidos') ?? 0),
  };
}

// Valida y normaliza el cuerpo. Los largos son los de las columnas (80 y 255).
function leerDatos(cuerpo) {
  const nombre = texto(cuerpo?.nombre);
  const descripcion = textoOpcional(cuerpo?.descripcion);
  if (!nombre) throw new ErrorHttp(400, 'El nombre es obligatorio.');
  if (nombre.length > 80) throw new ErrorHttp(400, 'El nombre puede tener como máximo 80 caracteres.');
  if (descripcion && descripcion.length > 255) {
    throw new ErrorHttp(400, 'La descripción puede tener como máximo 255 caracteres.');
  }
  return { nombre, descripcion };
}

// MySQL compara sin distinguir mayúsculas ni tildes (collation utf8mb4_..._ci), así que
// "Diseño" y "diseño" cuentan como el mismo nombre, tanto acá como en el índice único.
async function verificarNombreLibre(nombre, idPropio = null) {
  const where = { nombre };
  if (idPropio) where.id = { [Op.ne]: idPropio };
  if (await Categoria.findOne({ where, attributes: ['id'] })) {
    throw new ErrorHttp(409, 'Ya existe una categoría con ese nombre.');
  }
}

async function buscarCategoria(id) {
  const categoria = await Categoria.findByPk(id, {
    attributes: { include: [[CANTIDAD_CONTENIDOS, 'cantidadContenidos']] },
  });
  if (!categoria) throw new ErrorHttp(404, 'Categoría no encontrada.');
  return categoria;
}

// GET /api/categorias
async function listar(req, res) {
  const categorias = await Categoria.findAll({
    attributes: { include: [[CANTIDAD_CONTENIDOS, 'cantidadContenidos']] },
    order: [['nombre', 'ASC']],
  });
  res.json(categorias.map(categoriaPublica));
}

// POST /api/categorias   { nombre, descripcion? }
async function crear(req, res) {
  const datos = leerDatos(req.body);
  await verificarNombreLibre(datos.nombre);
  const categoria = await Categoria.create(datos);
  res.status(201).json(categoriaPublica(await buscarCategoria(categoria.id)));
}

// PUT /api/categorias/:id   { nombre, descripcion? }
async function actualizar(req, res) {
  const datos = leerDatos(req.body);
  const categoria = await buscarCategoria(req.id);
  await verificarNombreLibre(datos.nombre, categoria.id);
  await categoria.update(datos);
  res.json(categoriaPublica(await buscarCategoria(categoria.id)));
}

// DELETE /api/categorias/:id
async function eliminar(req, res) {
  const categoria = await buscarCategoria(req.id);
  // Los contenidos que la usaban NO se borran: quedan "sin categoría" (onDelete: 'SET NULL' en
  // models/index.js). Borrar una categoría no puede hacer perder publicaciones de los usuarios.
  await categoria.destroy();
  res.status(204).end();
}

module.exports = { listar, crear, actualizar, eliminar };
