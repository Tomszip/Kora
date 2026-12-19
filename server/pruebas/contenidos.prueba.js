// Pruebas de contenidos: subir, validar archivos, compartir, campana, permisos de descarga y
// moderación. Usa tres cuentas: A (autora), B (destinataria) y C (ajena), más un admin.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { levantarApp, registrar, limpiar } = require('./ayuda');
const { Usuario, Contenido, Categoria } = require('../src/models');
const { rutaCompleta, CARPETA_UPLOADS } = require('../src/utils/archivos');

// Archivos mínimos pero reales: los primeros bytes son la firma del formato.
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c626001000000ffff03000006000557bfabd40000000049454e44ae426082', 'hex');
const PDF = Buffer.from('%PDF-1.4\n%prueba\n');

function formulario(campos, archivo) {
  const datos = new FormData();
  for (const [clave, valor] of Object.entries(campos)) datos.append(clave, valor);
  if (archivo) datos.append('archivo', new Blob([archivo.bytes]), archivo.nombre);
  return datos;
}

let api;
let A;
let B;
let C;
let admin;
let categoria;
let idTexto;
let idImagen;
let idPdf;

before(async () => {
  api = levantarApp();
  A = await registrar(api, 'contA');
  B = await registrar(api, 'contB');
  C = await registrar(api, 'contC');
  admin = await registrar(api, 'contAdmin');
  await Usuario.update({ rol: 'admin' }, { where: { id: admin.usuario.id } });
  categoria = await Categoria.create({ nombre: `Prueba ${Date.now()}` });
});

after(async () => {
  await api.cerrar();
  await categoria.destroy();
  await limpiar([A.email, B.email, C.email, admin.email]);
});

test('subir un contenido de texto, con categoría', async () => {
  const { estado, cuerpo } = await api.pedir('POST', '/contenidos', {
    token: A.token,
    cuerpo: formulario({ titulo: 'Nota', texto: 'Hola', tipo: 'texto', categoriaId: String(categoria.id) }),
  });
  assert.equal(estado, 201);
  assert.equal(cuerpo.archivoUrl, null);
  assert.equal(cuerpo.categoria.nombre, categoria.nombre);
  assert.deepEqual(cuerpo.destinatarios, []);
  idTexto = cuerpo.id;
});

test('subir una imagen y un PDF: se guardan en disco con nombre aleatorio', async () => {
  const imagen = await api.pedir('POST', '/contenidos', {
    token: A.token,
    cuerpo: formulario({ titulo: 'Logo', tipo: 'imagen' }, { bytes: PNG, nombre: 'logo.PNG' }),
  });
  assert.equal(imagen.estado, 201);
  assert.equal(imagen.cuerpo.extension, 'png');
  assert.equal(imagen.cuerpo.archivoUrl, `/api/contenidos/${imagen.cuerpo.id}/archivo`);
  assert.equal('rutaArchivo' in imagen.cuerpo, false, 'la ruta interna no sale de la API');
  idImagen = imagen.cuerpo.id;

  const pdf = await api.pedir('POST', '/contenidos', {
    token: A.token,
    cuerpo: formulario({ titulo: 'Contrato', tipo: 'archivo' }, { bytes: PDF, nombre: 'contrato.pdf' }),
  });
  assert.equal(pdf.estado, 201);
  idPdf = pdf.cuerpo.id;

  const guardado = await Contenido.findByPk(idImagen);
  assert.match(guardado.rutaArchivo, /^contenido_[0-9a-f-]{36}\.png$/);
  assert.ok(fs.existsSync(rutaCompleta(guardado.rutaArchivo)));
});

test('alta: rechaza datos y archivos inválidos', async () => {
  const casos = {
    'sin título': formulario({ titulo: '', texto: 'x', tipo: 'texto' }),
    'tipo inexistente': formulario({ titulo: 'x', tipo: 'video' }),
    'texto vacío': formulario({ titulo: 'x', tipo: 'texto' }),
    'imagen sin archivo': formulario({ titulo: 'x', tipo: 'imagen' }),
    'extensión no permitida': formulario({ titulo: 'x', tipo: 'archivo' }, { bytes: PDF, nombre: 'virus.exe' }),
    'pdf subido como imagen': formulario({ titulo: 'x', tipo: 'imagen' }, { bytes: PDF, nombre: 'a.pdf' }),
    'texto disfrazado de .png': formulario({ titulo: 'x', tipo: 'imagen' }, { bytes: Buffer.from('<?php echo 1;'), nombre: 'a.png' }),
    'categoría inexistente': formulario({ titulo: 'x', texto: 'x', tipo: 'texto', categoriaId: '99999999' }),
    'más de 10 MB': formulario({ titulo: 'x', tipo: 'archivo' }, { bytes: Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)]), nombre: 'g.pdf' }),
    'archivo en otro campo': (() => { const f = formulario({ titulo: 'x', tipo: 'imagen' }); f.append('otro', new Blob([PNG]), 'a.png'); return f; })(),
  };
  const antes = fs.readdirSync(CARPETA_UPLOADS).length;
  for (const [caso, cuerpo] of Object.entries(casos)) {
    const { estado } = await api.pedir('POST', '/contenidos', { token: A.token, cuerpo });
    assert.equal(estado, 400, caso);
  }
  const despues = fs.readdirSync(CARPETA_UPLOADS).length;
  assert.equal(despues, antes, 'ningún alta rechazada deja archivos en disco');
});

test('buscar usuarios para compartir: por nombre o email, sin uno mismo', async () => {
  const { cuerpo } = await api.pedir('GET', `/usuarios/buscar?q=${encodeURIComponent('contB_')}`, { token: A.token });
  assert.deepEqual(cuerpo.map((u) => u.id), [B.usuario.id]);
  const propio = await api.pedir('GET', `/usuarios/buscar?q=${encodeURIComponent(A.email)}`, { token: A.token });
  assert.equal(propio.cuerpo.length, 0);
  assert.equal((await api.pedir('GET', '/usuarios/buscar?q=a', { token: A.token })).cuerpo.length, 0, 'mínimo 2 letras');
  assert.equal((await api.pedir('GET', '/usuarios/buscar?q=%25%25', { token: A.token })).cuerpo.length, 0, '% se busca literal');
});

test('compartir: valida destinatarios y no duplica', async () => {
  const ruta = `/contenidos/${idImagen}/compartir`;
  assert.equal((await api.pedir('POST', ruta, { token: A.token, cuerpo: { usuarioIds: [] } })).estado, 400);
  assert.equal((await api.pedir('POST', ruta, { token: A.token, cuerpo: { usuarioIds: [A.usuario.id] } })).estado, 400);
  assert.equal((await api.pedir('POST', ruta, { token: A.token, cuerpo: { usuarioIds: [99999999] } })).estado, 400);
  assert.equal((await api.pedir('POST', ruta, { token: B.token, cuerpo: { usuarioIds: [C.usuario.id] } })).estado, 404, 'solo el autor comparte');

  const primera = await api.pedir('POST', ruta, { token: A.token, cuerpo: { usuarioIds: [B.usuario.id, B.usuario.id] } });
  assert.deepEqual(primera.cuerpo, { compartidos: 1, yaLoTenian: 0 });
  const segunda = await api.pedir('POST', ruta, { token: A.token, cuerpo: { usuarioIds: [B.usuario.id] } });
  assert.deepEqual(segunda.cuerpo, { compartidos: 0, yaLoTenian: 1 });

  await api.pedir('POST', `/contenidos/${idTexto}/compartir`, { token: A.token, cuerpo: { usuarioIds: [B.usuario.id] } });

  const mios = await api.pedir('GET', '/contenidos', { token: A.token });
  const imagen = mios.cuerpo.find((c) => c.id === idImagen);
  assert.deepEqual(imagen.destinatarios, [{ id: B.usuario.id, nombre: B.nombre }]);
});

test('compartidos conmigo y la campana', async () => {
  assert.deepEqual((await api.pedir('GET', '/contenidos/compartidos/no-leidos', { token: B.token })).cuerpo, { cantidad: 2 });

  const lista = await api.pedir('GET', '/contenidos/compartidos', { token: B.token });
  assert.equal(lista.cuerpo.length, 2);
  assert.equal(lista.cuerpo[0].autor.id, A.usuario.id);
  assert.equal(lista.cuerpo[0].leido, false);

  // Listar no marca nada: eso es un pedido aparte.
  assert.equal((await api.pedir('GET', '/contenidos/compartidos/no-leidos', { token: B.token })).cuerpo.cantidad, 2);
  assert.deepEqual((await api.pedir('PATCH', '/contenidos/compartidos/leidos', { token: B.token })).cuerpo, { marcados: 2 });
  assert.equal((await api.pedir('GET', '/contenidos/compartidos/no-leidos', { token: B.token })).cuerpo.cantidad, 0);

  assert.equal((await api.pedir('GET', '/contenidos/compartidos', { token: C.token })).cuerpo.length, 0);
});

test('descargar archivo: autor, destinatario y admin sí; un ajeno no', async () => {
  const ruta = `/contenidos/${idImagen}/archivo`;
  for (const quien of [A, B, admin]) {
    const { estado, cuerpo, encabezados } = await api.pedir('GET', ruta, { token: quien.token, binario: true });
    assert.equal(estado, 200);
    assert.ok(cuerpo.equals(PNG), 'llega el mismo archivo');
    assert.equal(encabezados.get('content-type'), 'image/png');
    assert.match(encabezados.get('content-disposition'), /^inline/);
  }
  assert.equal((await api.pedir('GET', ruta, { token: C.token })).estado, 404);
  assert.equal((await api.pedir('GET', ruta)).estado, 401);

  const pdf = await api.pedir('GET', `/contenidos/${idPdf}/archivo`, { token: A.token, binario: true });
  assert.match(pdf.encabezados.get('content-disposition'), /^attachment; filename="?Contrato\.pdf"?/);
  assert.equal((await api.pedir('GET', `/contenidos/${idTexto}/archivo`, { token: A.token })).estado, 404, 'un texto no tiene archivo');
});

test('dejar de compartir: solo el autor; el destinatario deja de verlo al instante', async () => {
  const ruta = `/contenidos/${idTexto}/compartir/${B.usuario.id}`;
  assert.equal((await api.pedir('DELETE', ruta, { token: B.token })).estado, 404, 'el destinatario no puede');
  assert.equal((await api.pedir('DELETE', ruta, { token: C.token })).estado, 404, 'un ajeno tampoco');
  assert.equal((await api.pedir('DELETE', `/contenidos/${idTexto}/compartir/abc`, { token: A.token })).estado, 400);
  assert.equal((await api.pedir('DELETE', `/contenidos/${idTexto}/compartir/${C.usuario.id}`, { token: A.token })).estado, 404, 'con C no estaba compartido');

  assert.equal((await api.pedir('DELETE', ruta, { token: A.token })).estado, 204);
  assert.equal((await api.pedir('GET', '/contenidos/compartidos', { token: B.token })).cuerpo.some((c) => c.id === idTexto), false);
  const texto = (await api.pedir('GET', '/contenidos', { token: A.token })).cuerpo.find((c) => c.id === idTexto);
  assert.deepEqual(texto.destinatarios, []);
  assert.equal((await api.pedir('DELETE', ruta, { token: A.token })).estado, 404, 'la segunda vez ya no está');

  // Se puede volver a compartir (y vuelve a llegar como nuevo).
  const otraVez = await api.pedir('POST', `/contenidos/${idTexto}/compartir`, { token: A.token, cuerpo: { usuarioIds: [B.usuario.id] } });
  assert.deepEqual(otraVez.cuerpo, { compartidos: 1, yaLoTenian: 0 });
});

test('moderación: solo el admin; un contenido oculto desaparece para todos menos el admin', async () => {
  assert.equal((await api.pedir('GET', '/contenidos/todos', { token: A.token })).estado, 403);
  assert.equal((await api.pedir('PATCH', `/contenidos/${idImagen}/estado`, { token: A.token, cuerpo: { estado: 'oculto' } })).estado, 403);

  const todos = await api.pedir('GET', '/contenidos/todos', { token: admin.token });
  assert.ok(todos.cuerpo.some((c) => c.id === idImagen && c.autor.id === A.usuario.id));

  assert.equal((await api.pedir('PATCH', `/contenidos/${idImagen}/estado`, { token: admin.token, cuerpo: { estado: 'borrado' } })).estado, 400);
  const oculto = await api.pedir('PATCH', `/contenidos/${idImagen}/estado`, { token: admin.token, cuerpo: { estado: 'Oculto' } });
  assert.equal(oculto.cuerpo.estado, 'oculto');

  assert.equal((await api.pedir('GET', '/contenidos', { token: A.token })).cuerpo.some((c) => c.id === idImagen), false);
  assert.equal((await api.pedir('GET', '/contenidos/compartidos', { token: B.token })).cuerpo.some((c) => c.id === idImagen), false);
  assert.equal((await api.pedir('GET', `/contenidos/${idImagen}/archivo`, { token: B.token })).estado, 404);
  assert.equal((await api.pedir('GET', `/contenidos/${idImagen}/archivo`, { token: admin.token, binario: true })).estado, 200);
  assert.equal((await api.pedir('POST', `/contenidos/${idImagen}/compartir`, { token: A.token, cuerpo: { usuarioIds: [C.usuario.id] } })).estado, 404);

  await api.pedir('PATCH', `/contenidos/${idImagen}/estado`, { token: admin.token, cuerpo: { estado: 'visible' } });
  assert.equal((await api.pedir('GET', '/contenidos/compartidos', { token: B.token })).cuerpo.some((c) => c.id === idImagen), true);
});

test('eliminar: otro usuario no puede; el autor sí y se borra el archivo del disco', async () => {
  assert.equal((await api.pedir('DELETE', `/contenidos/${idImagen}`, { token: B.token })).estado, 404);

  const { rutaArchivo } = await Contenido.findByPk(idImagen);
  assert.equal((await api.pedir('DELETE', `/contenidos/${idImagen}`, { token: A.token })).estado, 204);
  assert.equal(fs.existsSync(rutaCompleta(rutaArchivo)), false);
  assert.equal((await api.pedir('GET', '/contenidos/compartidos', { token: B.token })).cuerpo.length, 1, 'se fue también de lo compartido');

  assert.equal((await api.pedir('DELETE', `/contenidos/${idPdf}`, { token: admin.token })).estado, 204, 'el admin borra cualquiera');
});

test('categorías: cualquier usuario logueado puede listarlas', async () => {
  const { estado, cuerpo } = await api.pedir('GET', '/categorias', { token: B.token });
  assert.equal(estado, 200);
  assert.ok(cuerpo.some((c) => c.id === categoria.id));
});
