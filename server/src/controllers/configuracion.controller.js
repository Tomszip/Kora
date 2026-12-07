// Configuración del sitio (nombre y tema por defecto) y temas (estilos).
//
// Dos niveles de tema, como en PW1:
// - el tema del sitio, que elige el admin y ven todos los que no eligieron otro;
// - el tema personal, que cada usuario puede elegir para sí mismo sin afectar a nadie más.
const { sequelize, Configuracion, Tema, Usuario } = require('../models');
const ErrorHttp = require('../utils/ErrorHttp');
const { texto } = require('../utils/validacion');

const ID_CONFIGURACION = 1; // La tabla tiene una sola fila.

function temaPublico(tema) {
  return { id: tema.id, nombre: tema.nombre, archivoCss: tema.archivoCss };
}

// Lee un id de tema del cuerpo: entero positivo de un tema que exista. Si no existe es 400 (dato
// inválido en el pedido), igual que una categoría inexistente al subir un contenido.
async function leerTema(valor) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorHttp(400, 'El tema elegido no es válido.');
  }
  const tema = await Tema.findByPk(id);
  if (!tema) {
    throw new ErrorHttp(400, 'El tema elegido no existe.');
  }
  return tema;
}

async function leerConfiguracion() {
  return Configuracion.findByPk(ID_CONFIGURACION, {
    include: [{ model: Tema, as: 'temaActivo' }],
  });
}

// GET /api/configuracion — PÚBLICA (sin token): el login y el registro necesitan el nombre del
// sitio y el tema antes de que haya sesión. No tiene nada sensible.
async function obtener(req, res) {
  const configuracion = await leerConfiguracion();
  // Sin la fila de configuración, o antes de que el instalador cree el admin, el sitio no está
  // listo: el frontend usa "instalado" para mostrar un aviso en vez del login.
  if (!configuracion) {
    return res.json({ instalado: false, nombreSitio: null, temaActivo: null });
  }
  res.json({
    instalado: configuracion.instalado,
    nombreSitio: configuracion.nombreSitio,
    temaActivo: temaPublico(configuracion.temaActivo),
  });
}

// PUT /api/configuracion   { nombreSitio, temaActivoId } — solo admin.
async function actualizar(req, res) {
  const nombreSitio = texto(req.body?.nombreSitio);
  if (!nombreSitio) throw new ErrorHttp(400, 'El nombre del sitio es obligatorio.');
  if (nombreSitio.length > 100) throw new ErrorHttp(400, 'El nombre del sitio puede tener como máximo 100 caracteres.');
  const tema = await leerTema(req.body?.temaActivoId);

  const configuracion = await leerConfiguracion();
  if (!configuracion) throw new ErrorHttp(404, 'El sitio todavía no tiene configuración inicial.');

  // Transacción: son tres UPDATE que tienen que pasar todos o ninguno. Si fallara el tercero sin
  // transacción, quedaría marcado como activo un tema distinto del que dice la configuración.
  // Con la forma "administrada" (pasar una función), Sequelize hace COMMIT si la función termina
  // bien y ROLLBACK si lanza un error. Cada consulta de adentro tiene que recibir { transaction }.
  await sequelize.transaction(async (transaction) => {
    await Tema.update({ activo: false }, { where: {}, transaction });
    await Tema.update({ activo: true }, { where: { id: tema.id }, transaction });
    await configuracion.update({ nombreSitio, temaActivoId: tema.id }, { transaction });
  });

  const actualizada = await leerConfiguracion();
  res.json({
    instalado: actualizada.instalado,
    nombreSitio: actualizada.nombreSitio,
    temaActivo: temaPublico(actualizada.temaActivo),
  });
}

// GET /api/temas — cualquier usuario logueado (para elegir el suyo).
async function listarTemas(req, res) {
  const temas = await Tema.findAll({ order: [['id', 'ASC']] });
  res.json(temas.map((t) => ({ ...temaPublico(t), activo: t.activo })));
}

// El tema que ve el usuario: el suyo si eligió uno, si no el del sitio.
async function temaEfectivo(usuarioId) {
  const usuario = await Usuario.findByPk(usuarioId, {
    attributes: ['id', 'temaPreferidoId'],
    include: [{ model: Tema, as: 'temaPreferido' }],
  });
  if (usuario.temaPreferido) {
    return { tema: temaPublico(usuario.temaPreferido), esPersonal: true };
  }
  const configuracion = await leerConfiguracion();
  // esPersonal le permite a la pantalla distinguir "elegí este" de "uso el del sitio".
  return { tema: configuracion ? temaPublico(configuracion.temaActivo) : null, esPersonal: false };
}

// GET /api/temas/mio
async function obtenerMiTema(req, res) {
  res.json(await temaEfectivo(req.usuario.id));
}

// PUT /api/temas/mio   { temaId }  — temaId: null vuelve al tema del sitio.
// No hace falta ser admin: es una preferencia propia y no cambia lo que ven los demás.
async function elegirMiTema(req, res) {
  const valor = req.body?.temaId;
  if (valor === undefined) throw new ErrorHttp(400, 'Falta el tema (temaId, o null para usar el del sitio).');
  const temaPreferidoId = valor === null ? null : (await leerTema(valor)).id;

  await Usuario.update({ temaPreferidoId }, { where: { id: req.usuario.id } });
  res.json(await temaEfectivo(req.usuario.id));
}

module.exports = { obtener, actualizar, listarTemas, obtenerMiTema, elegirMiTema };
