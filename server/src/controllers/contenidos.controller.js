// Contenidos: la Parte 1 de la consigna (subir y compartir) y la moderación de la Parte 2.
//
// Reglas de visibilidad, en un solo lugar:
// - El autor ve y borra sus contenidos visibles.
// - Un destinatario ve los visibles que le compartieron.
// - Un contenido "oculto" por el admin desaparece para todos menos para el admin.
// - El admin ve todo, puede ocultar/mostrar y borrar cualquiera.
const ErrorHttp = require('../utils/ErrorHttp');
const { guardarArchivo, borrarArchivo, rutaCompleta, extensionDe } = require('../utils/archivos');
const { Contenido, ContenidoCompartido, Categoria, Usuario } = require('../models');

// Qué datos de las tablas relacionadas se traen en cada consulta (los "include" de Sequelize se
// traducen a JOIN). Se declaran una vez para no repetirlos en cada función.
const INCLUIR_CATEGORIA = { model: Categoria, as: 'categoria', attributes: ['id', 'nombre'] };
const INCLUIR_AUTOR = { model: Usuario, as: 'autor', attributes: ['id', 'nombre', 'email'] };
const INCLUIR_DESTINATARIOS = {
  model: Usuario,
  as: 'destinatarios',
  attributes: ['id', 'nombre'],
  // "through" es la tabla intermedia: sin esto, cada destinatario traería también su fila de
  // contenidos_compartidos completa.
  through: { attributes: [] },
};

// La ruta interna del archivo (rutaArchivo) nunca sale de la API: el frontend recibe la URL del
// endpoint que lo entrega controlando permisos.
function contenidoPublico(contenido) {
  return {
    id: contenido.id,
    titulo: contenido.titulo,
    texto: contenido.texto,
    tipo: contenido.tipo,
    archivoUrl: contenido.rutaArchivo ? `/api/contenidos/${contenido.id}/archivo` : null,
    extension: contenido.rutaArchivo ? extensionDe(contenido.rutaArchivo) : null,
    estado: contenido.estado,
    fechaCreacion: contenido.fechaCreacion,
    categoria: contenido.categoria ? { id: contenido.categoria.id, nombre: contenido.categoria.nombre } : null,
    // Solo vienen si la consulta los incluyó.
    ...(contenido.autor && { autor: { id: contenido.autor.id, nombre: contenido.autor.nombre, email: contenido.autor.email } }),
    ...(contenido.destinatarios && {
      destinatarios: contenido.destinatarios.map((u) => ({ id: u.id, nombre: u.nombre })),
    }),
  };
}

const ORDEN_RECIENTES = [['fechaCreacion', 'DESC'], ['id', 'DESC']];

// GET /api/contenidos — mis contenidos.
async function listarMios(req, res) {
  const contenidos = await Contenido.findAll({
    where: { usuarioId: req.usuario.id, estado: 'visible' },
    include: [INCLUIR_CATEGORIA, INCLUIR_DESTINATARIOS],
    order: ORDEN_RECIENTES,
  });
  res.json(contenidos.map(contenidoPublico));
}

// POST /api/contenidos — llega ya validado por validarContenido.
async function crear(req, res) {
  const { titulo, texto, tipo, categoriaId, extension } = req.datos;

  // El archivo se escribe en disco recién ahora, con todo validado.
  const rutaArchivo = tipo === 'texto' ? null : await guardarArchivo(req.file.buffer, extension);

  let contenido;
  try {
    contenido = await Contenido.create({ usuarioId: req.usuario.id, titulo, texto, tipo, categoriaId, rutaArchivo });
  } catch (error) {
    // Si la base falla, el archivo ya escrito quedaría huérfano: se borra antes de seguir el error.
    await borrarArchivo(rutaArchivo);
    throw error;
  }

  await contenido.reload({ include: [INCLUIR_CATEGORIA, INCLUIR_DESTINATARIOS] });
  res.status(201).json(contenidoPublico(contenido));
}

// DELETE /api/contenidos/:id — el autor borra el suyo; el admin, cualquiera.
async function eliminar(req, res) {
  const esAdmin = req.usuario.rol === 'admin';
  const contenido = await Contenido.findOne({
    where: esAdmin ? { id: req.id } : { id: req.id, usuarioId: req.usuario.id, estado: 'visible' },
  });
  if (!contenido) {
    throw new ErrorHttp(404, 'Contenido no encontrado.');
  }

  // Primero la base (las filas de compartidos se van en cascada) y después el archivo: si el
  // borrado del archivo fallara, queda un archivo suelto en disco, que es menos grave que una
  // fila en la base apuntando a un archivo que ya no existe.
  await contenido.destroy();
  await borrarArchivo(contenido.rutaArchivo);
  res.status(204).end();
}

// POST /api/contenidos/:id/compartir  { usuarioIds: [3, 8] }
async function compartir(req, res) {
  const { usuarioIds } = req.body ?? {};
  if (!Array.isArray(usuarioIds) || usuarioIds.length === 0 || usuarioIds.length > 50) {
    throw new ErrorHttp(400, 'Elegí al menos un usuario (y no más de 50 por vez).');
  }

  // Ids enteros positivos, sin repetir y sin incluirse a uno mismo.
  const ids = [...new Set(usuarioIds.map(Number))].filter(
    (id) => Number.isInteger(id) && id > 0 && id !== req.usuario.id
  );
  if (ids.length === 0) {
    throw new ErrorHttp(400, 'No hay destinatarios válidos.');
  }

  // Solo el autor puede compartir, y solo lo que sigue visible.
  const contenido = await Contenido.findOne({
    where: { id: req.id, usuarioId: req.usuario.id, estado: 'visible' },
  });
  if (!contenido) {
    throw new ErrorHttp(404, 'Contenido no encontrado.');
  }

  // Los destinatarios tienen que existir y estar activos. Si falta alguno se rechaza todo el
  // pedido: compartir "a medias" sin avisar confundiría a quien comparte.
  const destinatarios = await Usuario.findAll({ where: { id: ids, estado: 'activo' }, attributes: ['id'] });
  if (destinatarios.length !== ids.length) {
    throw new ErrorHttp(400, 'Alguno de los usuarios elegidos no existe o está inactivo.');
  }

  // Los que ya lo tenían no se vuelven a insertar (y no se les vuelve a encender la campana).
  const existentes = await ContenidoCompartido.findAll({
    where: { contenidoId: contenido.id, usuarioId: ids },
    attributes: ['usuarioId'],
  });
  const yaCompartidos = new Set(existentes.map((fila) => fila.usuarioId));
  const nuevos = ids.filter((id) => !yaCompartidos.has(id));

  await ContenidoCompartido.bulkCreate(nuevos.map((usuarioId) => ({ contenidoId: contenido.id, usuarioId })));

  res.json({ compartidos: nuevos.length, yaLoTenian: yaCompartidos.size });
}

// DELETE /api/contenidos/:id/compartir/:usuarioId — dejar de compartir con una persona.
// Solo el autor. Se borra la fila de la tabla intermedia: el contenido sigue existiendo y el resto
// de los destinatarios lo sigue viendo; esa persona deja de verlo al instante.
async function dejarDeCompartir(req, res) {
  const usuarioId = Number(req.params.usuarioId);
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
    throw new ErrorHttp(400, 'El usuario no es válido.');
  }

  // Mismo criterio que para compartir: si no es mío, para mí "no existe" (404, no 403).
  const contenido = await Contenido.findOne({ where: { id: req.id, usuarioId: req.usuario.id } });
  if (!contenido) {
    throw new ErrorHttp(404, 'Contenido no encontrado.');
  }

  const borradas = await ContenidoCompartido.destroy({ where: { contenidoId: contenido.id, usuarioId } });
  if (borradas === 0) {
    throw new ErrorHttp(404, 'Ese contenido no estaba compartido con ese usuario.');
  }

  // 204: salió bien y no hay nada que devolver.
  res.status(204).end();
}

// GET /api/contenidos/compartidos — lo que otros compartieron conmigo.
async function listarCompartidosConmigo(req, res) {
  const filas = await ContenidoCompartido.findAll({
    where: { usuarioId: req.usuario.id },
    include: [{
      model: Contenido,
      as: 'contenido',
      // required: true convierte el JOIN en INNER JOIN: si el contenido está oculto, la fila
      // compartida no aparece.
      where: { estado: 'visible' },
      required: true,
      include: [INCLUIR_CATEGORIA, INCLUIR_AUTOR],
    }],
    order: [['fechaCompartido', 'DESC'], ['id', 'DESC']],
  });

  res.json(filas.map((fila) => ({
    ...contenidoPublico(fila.contenido),
    fechaCompartido: fila.fechaCompartido,
    leido: fila.leido,
  })));
}

// Cuántos compartidos visibles sin leer tengo. Es lo que muestra la campana.
async function contarNoLeidos(usuarioId) {
  return ContenidoCompartido.count({
    where: { usuarioId, leido: false },
    include: [{ model: Contenido, as: 'contenido', where: { estado: 'visible' }, required: true, attributes: [] }],
  });
}

// GET /api/contenidos/compartidos/no-leidos
async function noLeidos(req, res) {
  res.json({ cantidad: await contarNoLeidos(req.usuario.id) });
}

// PATCH /api/contenidos/compartidos/leidos — marca todo como leído (apaga la campana).
// En PW1 esto pasaba adentro del mismo pedido que listaba: un GET que modifica datos va contra
// REST (un GET debería poder repetirse sin efectos). Ahora son dos pedidos separados.
async function marcarLeidos(req, res) {
  const [marcados] = await ContenidoCompartido.update(
    { leido: true },
    { where: { usuarioId: req.usuario.id, leido: false } }
  );
  res.json({ marcados });
}

// GET /api/contenidos/:id/archivo — entrega el archivo solo a quien puede verlo.
// En PW1 los archivos estaban en una carpeta pública de Apache: cualquiera con la URL los bajaba,
// aunque no se los hubieran compartido.
async function descargarArchivo(req, res) {
  const contenido = await Contenido.findByPk(req.id);
  const usuario = req.usuario;

  let puedeVerlo = false;
  if (contenido && contenido.rutaArchivo) {
    if (usuario.rol === 'admin') {
      puedeVerlo = true;
    } else if (contenido.estado === 'visible') {
      puedeVerlo = contenido.usuarioId === usuario.id
        || Boolean(await ContenidoCompartido.findOne({ where: { contenidoId: contenido.id, usuarioId: usuario.id } }));
    }
  }
  if (!puedeVerlo) {
    throw new ErrorHttp(404, 'Archivo no encontrado.');
  }

  const extension = extensionDe(contenido.rutaArchivo);
  // Las imágenes se muestran en el navegador (inline); el resto se descarga (attachment). El
  // nombre de descarga se arma con el título, sin caracteres que rompan el encabezado.
  const nombreDescarga = `${contenido.titulo.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'archivo'}.${extension}`;
  res.attachment(nombreDescarga);
  if (contenido.tipo === 'imagen') {
    res.set('Content-Disposition', res.get('Content-Disposition').replace('attachment', 'inline'));
  }
  // nosniff: el navegador respeta el tipo declarado y no "adivina" (evita que un archivo se
  // interprete como HTML con scripts).
  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(rutaCompleta(contenido.rutaArchivo), (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({ mensaje: 'Archivo no encontrado.' });
    }
  });
}

// GET /api/contenidos/todos — moderación (solo admin): todo, de todos, incluidos los ocultos.
// GET /api/contenidos/todos?usuarioId=7 — solo las publicaciones de ese usuario (desde el ABM).
async function listarTodos(req, res) {
  const where = {};
  if (req.query.usuarioId !== undefined) {
    const usuarioId = Number(req.query.usuarioId);
    if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
      throw new ErrorHttp(400, 'El usuarioId no es válido.');
    }
    where.usuarioId = usuarioId;
  }
  const contenidos = await Contenido.findAll({
    where,
    include: [INCLUIR_CATEGORIA, INCLUIR_AUTOR],
    order: ORDEN_RECIENTES,
  });
  res.json(contenidos.map(contenidoPublico));
}

// PATCH /api/contenidos/:id/estado  { estado: "oculto" | "visible" } — moderación (solo admin).
async function cambiarEstado(req, res) {
  const estado = typeof req.body?.estado === 'string' ? req.body.estado.trim().toLowerCase() : '';
  if (!['visible', 'oculto'].includes(estado)) {
    throw new ErrorHttp(400, 'El estado tiene que ser "visible" u "oculto".');
  }
  const contenido = await Contenido.findByPk(req.id, { include: [INCLUIR_CATEGORIA, INCLUIR_AUTOR] });
  if (!contenido) {
    throw new ErrorHttp(404, 'Contenido no encontrado.');
  }
  await contenido.update({ estado });
  res.json(contenidoPublico(contenido));
}

module.exports = {
  listarMios,
  crear,
  eliminar,
  compartir,
  dejarDeCompartir,
  listarCompartidosConmigo,
  noLeidos,
  marcarLeidos,
  descargarArchivo,
  listarTodos,
  cambiarEstado,
};
