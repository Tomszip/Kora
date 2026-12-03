// Pruebas de la parte 2 de la consigna: el admin gestiona usuarios (ABM), categorías y las
// publicaciones de cada usuario. Y lo más importante: que un usuario común no pueda hacer nada de eso.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { levantarApp, registrar, datosUsuarioPrueba, limpiar } = require('./ayuda');
const { Usuario, Categoria, Contenido } = require('../src/models');
const { rutaCompleta } = require('../src/utils/archivos');

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c626001000000ffff03000006000557bfabd40000000049454e44ae426082', 'hex');
const sufijo = Date.now();

let api;
let admin;
let comun;
const emails = [];
const categoriasCreadas = [];

before(async () => {
  api = levantarApp();
  admin = await registrar(api, 'admAdmin');
  comun = await registrar(api, 'admComun');
  emails.push(admin.email, comun.email);
  await Usuario.update({ rol: 'admin' }, { where: { id: admin.usuario.id } });
});

after(async () => {
  await api.cerrar();
  await Categoria.destroy({ where: { id: categoriasCreadas } });
  await limpiar(emails);
});

// Da de alta un usuario desde el panel y lo anota para borrarlo al final.
async function crearDesdePanel(extra = {}) {
  const datos = { ...datosUsuarioPrueba('admCreado'), ...extra };
  emails.push(datos.email);
  const respuesta = await api.pedir('POST', '/usuarios', { token: admin.token, cuerpo: datos });
  return { ...respuesta, datos };
}

test('un usuario común no accede a nada del admin (403), pero sí a lo suyo', async () => {
  const t = comun.token;
  assert.equal((await api.pedir('GET', '/usuarios', { token: t })).estado, 403);
  assert.equal((await api.pedir('GET', `/usuarios/${admin.usuario.id}`, { token: t })).estado, 403);
  assert.equal((await api.pedir('POST', '/usuarios', { token: t, cuerpo: datosUsuarioPrueba('x') })).estado, 403);
  assert.equal((await api.pedir('PUT', `/usuarios/${comun.usuario.id}`, { token: t, cuerpo: { rol: 'admin' } })).estado, 403);
  assert.equal((await api.pedir('DELETE', `/usuarios/${admin.usuario.id}`, { token: t })).estado, 403);
  assert.equal((await api.pedir('POST', '/categorias', { token: t, cuerpo: { nombre: 'Hackeada' } })).estado, 403);
  assert.equal((await api.pedir('GET', '/contenidos/todos', { token: t })).estado, 403);

  // Lo que sí puede: buscar usuarios para compartir y leer las categorías.
  assert.equal((await api.pedir('GET', '/usuarios/buscar?q=adm', { token: t })).estado, 200);
  assert.equal((await api.pedir('GET', '/categorias', { token: t })).estado, 200);
});

test('alta de usuario: valida, puede crear admins y nunca devuelve la contraseña', async () => {
  const invalidos = {
    'sin nombre': { nombre: '' },
    'email malo': { email: 'no-es-email' },
    'clave corta': { contrasena: '123' },
    'clave no texto': { contrasena: 12345678 },
    'rol inventado': { rol: 'superadmin' },
  };
  for (const [caso, extra] of Object.entries(invalidos)) {
    const { estado } = await api.pedir('POST', '/usuarios', {
      token: admin.token,
      cuerpo: { ...datosUsuarioPrueba('admInvalido'), ...extra },
    });
    assert.equal(estado, 400, caso);
  }

  const { estado, cuerpo, datos } = await crearDesdePanel({ rol: 'Admin' });
  assert.equal(estado, 201);
  assert.equal(cuerpo.rol, 'admin');
  assert.equal(cuerpo.estado, 'activo');
  assert.equal(cuerpo.cantidadContenidos, 0);
  assert.equal(cuerpo.contrasena, undefined);

  // La cuenta creada puede iniciar sesión con la contraseña que le puso el admin.
  const login = await api.pedir('POST', '/auth/login', { cuerpo: { email: datos.email, contrasena: datos.contrasena } });
  assert.equal(login.estado, 200);

  // Email repetido: 409.
  const repetido = await api.pedir('POST', '/usuarios', {
    token: admin.token,
    cuerpo: { ...datosUsuarioPrueba('admRep'), email: datos.email },
  });
  assert.equal(repetido.estado, 409);
});

test('listado: trae a todos con la cantidad de publicaciones y sin contraseñas', async () => {
  const { estado, cuerpo } = await api.pedir('GET', '/usuarios', { token: admin.token });
  assert.equal(estado, 200);
  const comunEnLista = cuerpo.find((u) => u.id === comun.usuario.id);
  assert.ok(comunEnLista);
  assert.equal(typeof comunEnLista.cantidadContenidos, 'number');
  assert.ok(cuerpo.every((u) => u.contrasena === undefined));
  assert.equal((await api.pedir('GET', '/usuarios/999999999', { token: admin.token })).estado, 404);
});

test('el admin no puede quitarse el rol, desactivarse ni borrarse a sí mismo', async () => {
  const ruta = `/usuarios/${admin.usuario.id}`;
  const base = { nombre: 'Admin', email: admin.email, rol: 'admin', estado: 'activo' };
  assert.equal((await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { ...base, rol: 'usuario' } })).estado, 400);
  assert.equal((await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { ...base, estado: 'inactivo' } })).estado, 400);
  assert.equal((await api.pedir('DELETE', ruta, { token: admin.token })).estado, 400);
  // Editar sus propios datos sin tocar rol ni estado sí puede.
  assert.equal((await api.pedir('PUT', ruta, { token: admin.token, cuerpo: base })).estado, 200);
});

test('desactivar a un usuario lo deja afuera al instante, aunque su token no haya vencido', async () => {
  const { cuerpo: creado, datos } = await crearDesdePanel();
  const { cuerpo: sesion } = await api.pedir('POST', '/auth/login', { cuerpo: { email: datos.email, contrasena: datos.contrasena } });
  assert.equal((await api.pedir('GET', '/auth/yo', { token: sesion.token })).estado, 200);

  const cambio = await api.pedir('PUT', `/usuarios/${creado.id}`, {
    token: admin.token,
    cuerpo: { nombre: datos.nombre, email: datos.email, rol: 'usuario', estado: 'inactivo' },
  });
  assert.equal(cambio.estado, 200);
  assert.equal(cambio.cuerpo.estado, 'inactivo');

  // El mismo token de antes ya no sirve, y tampoco puede volver a entrar.
  assert.equal((await api.pedir('GET', '/auth/yo', { token: sesion.token })).estado, 401);
  const login = await api.pedir('POST', '/auth/login', { cuerpo: { email: datos.email, contrasena: datos.contrasena } });
  assert.equal(login.estado, 403);
});

test('editar: valida, no deja repetir email y puede asignar una contraseña nueva', async () => {
  const { cuerpo: creado, datos } = await crearDesdePanel();
  const ruta = `/usuarios/${creado.id}`;
  const base = { nombre: 'Renombrado', email: datos.email, rol: 'usuario', estado: 'activo' };

  assert.equal((await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { ...base, estado: 'borrado' } })).estado, 400);
  assert.equal((await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { ...base, contrasena: '12' } })).estado, 400);
  assert.equal((await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { ...base, email: comun.email } })).estado, 409);
  assert.equal((await api.pedir('PUT', '/usuarios/999999999', { token: admin.token, cuerpo: base })).estado, 404);

  const nueva = 'nueva-clave-de-prueba';
  const ok = await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { ...base, contrasena: nueva } });
  assert.equal(ok.estado, 200);
  assert.equal(ok.cuerpo.nombre, 'Renombrado');

  const vieja = await api.pedir('POST', '/auth/login', { cuerpo: { email: datos.email, contrasena: datos.contrasena } });
  assert.equal(vieja.estado, 401);
  const conNueva = await api.pedir('POST', '/auth/login', { cuerpo: { email: datos.email, contrasena: nueva } });
  assert.equal(conNueva.estado, 200);
});

test('eliminar un usuario borra sus publicaciones y también sus archivos del disco', async () => {
  const { cuerpo: creado, datos } = await crearDesdePanel();
  const { cuerpo: sesion } = await api.pedir('POST', '/auth/login', { cuerpo: { email: datos.email, contrasena: datos.contrasena } });

  const formulario = new FormData();
  formulario.append('titulo', 'Foto a borrar');
  formulario.append('tipo', 'imagen');
  formulario.append('archivo', new Blob([PNG]), 'foto.png');
  const subida = await api.pedir('POST', '/contenidos', { token: sesion.token, cuerpo: formulario });
  assert.equal(subida.estado, 201);
  const { rutaArchivo } = await Contenido.findByPk(subida.cuerpo.id);
  assert.ok(fs.existsSync(rutaCompleta(rutaArchivo)));

  // El admin ve sus publicaciones filtrando por usuario.
  const suyas = await api.pedir('GET', `/contenidos/todos?usuarioId=${creado.id}`, { token: admin.token });
  assert.deepEqual(suyas.cuerpo.map((c) => c.id), [subida.cuerpo.id]);
  assert.equal((await api.pedir('GET', '/contenidos/todos?usuarioId=abc', { token: admin.token })).estado, 400);

  assert.equal((await api.pedir('DELETE', `/usuarios/${creado.id}`, { token: admin.token })).estado, 204);
  assert.equal(await Usuario.count({ where: { id: creado.id } }), 0);
  assert.equal(await Contenido.count({ where: { id: subida.cuerpo.id } }), 0);
  assert.ok(!fs.existsSync(rutaCompleta(rutaArchivo)), 'el archivo tendría que haberse borrado del disco');
  assert.equal((await api.pedir('DELETE', `/usuarios/${creado.id}`, { token: admin.token })).estado, 404);
});

test('categorías: alta, nombre único (sin importar mayúsculas), edición y validaciones', async () => {
  const nombre = `Diseño ${sufijo}`;
  const alta = await api.pedir('POST', '/categorias', { token: admin.token, cuerpo: { nombre: `  ${nombre} `, descripcion: '' } });
  assert.equal(alta.estado, 201);
  assert.equal(alta.cuerpo.nombre, nombre);
  assert.equal(alta.cuerpo.descripcion, null);
  categoriasCreadas.push(alta.cuerpo.id);

  const repetida = await api.pedir('POST', '/categorias', { token: admin.token, cuerpo: { nombre: nombre.toUpperCase() } });
  assert.equal(repetida.estado, 409);

  assert.equal((await api.pedir('POST', '/categorias', { token: admin.token, cuerpo: { nombre: '' } })).estado, 400);
  assert.equal((await api.pedir('POST', '/categorias', { token: admin.token, cuerpo: { nombre: 'x'.repeat(81) } })).estado, 400);

  const otra = await api.pedir('POST', '/categorias', { token: admin.token, cuerpo: { nombre: `Fotos ${sufijo}` } });
  categoriasCreadas.push(otra.cuerpo.id);
  // Renombrar a un nombre que ya usa OTRA: 409. Guardarla con su mismo nombre: bien.
  const ruta = `/categorias/${otra.cuerpo.id}`;
  assert.equal((await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { nombre } })).estado, 409);
  const editada = await api.pedir('PUT', ruta, { token: admin.token, cuerpo: { nombre: `Fotos ${sufijo}`, descripcion: 'Imágenes' } });
  assert.equal(editada.estado, 200);
  assert.equal(editada.cuerpo.descripcion, 'Imágenes');
  assert.equal((await api.pedir('PUT', '/categorias/999999999', { token: admin.token, cuerpo: { nombre: 'X' } })).estado, 404);
});

test('borrar una categoría deja sus contenidos "sin categoría", no los borra', async () => {
  const { cuerpo: categoria } = await api.pedir('POST', '/categorias', { token: admin.token, cuerpo: { nombre: `Temporal ${sufijo}` } });
  categoriasCreadas.push(categoria.id);

  const formulario = new FormData();
  formulario.append('titulo', 'Nota');
  formulario.append('tipo', 'texto');
  formulario.append('texto', 'Hola');
  formulario.append('categoriaId', String(categoria.id));
  const { cuerpo: contenido } = await api.pedir('POST', '/contenidos', { token: comun.token, cuerpo: formulario });

  const lista = await api.pedir('GET', '/categorias', { token: admin.token });
  assert.equal(lista.cuerpo.find((c) => c.id === categoria.id).cantidadContenidos, 1);

  assert.equal((await api.pedir('DELETE', `/categorias/${categoria.id}`, { token: admin.token })).estado, 204);
  const sigue = await Contenido.findByPk(contenido.id);
  assert.ok(sigue, 'el contenido tiene que seguir existiendo');
  assert.equal(sigue.categoriaId, null);
  assert.equal((await api.pedir('DELETE', `/categorias/${categoria.id}`, { token: admin.token })).estado, 404);
});
