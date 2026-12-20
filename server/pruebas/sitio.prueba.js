// Pruebas de dashboard, búsqueda global, configuración del sitio y temas.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { levantarApp, registrar, limpiar } = require('./ayuda');
const { Usuario, Configuracion, Tema } = require('../src/models');

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c626001000000ffff03000006000557bfabd40000000049454e44ae426082', 'hex');
// Palabra rara para que la búsqueda no encuentre datos de otras pruebas o de la base.
const CLAVE = `zq${Date.now().toString(36)}`;

let api;
let A; // usuaria con datos
let B; // le comparte algo a A
let C; // ajena: no tiene que ver nada de A
let admin;
let configuracionOriginal;
let temas;

function formulario(campos, archivo) {
  const datos = new FormData();
  for (const [clave, valor] of Object.entries(campos)) datos.append(clave, valor);
  if (archivo) datos.append('archivo', new Blob([archivo]), 'foto.png');
  return datos;
}

before(async () => {
  api = levantarApp();
  A = await registrar(api, `${CLAVE}A`);
  B = await registrar(api, 'sitioB');
  C = await registrar(api, 'sitioC');
  admin = await registrar(api, 'sitioAdmin');
  await Usuario.update({ rol: 'admin' }, { where: { id: admin.usuario.id } });
  configuracionOriginal = (await Configuracion.findByPk(1)).get({ plain: true });
  temas = await Tema.findAll({ order: [['id', 'ASC']] });

  // Datos de A: 2 clientes (uno activo), una conversación con un mensaje, un texto y una imagen.
  const t = A.token;
  const cliente = { email: 'c@empresa.com', telefono: '11 5555-0000', empresa: 'Acme' };
  const { cuerpo: ana } = await api.pedir('POST', '/clientes', { token: t, cuerpo: { ...cliente, nombre: `Ana ${CLAVE}`, estado: 'activo' } });
  await api.pedir('POST', '/clientes', { token: t, cuerpo: { ...cliente, nombre: 'Beto', email: 'beto@empresa.com' } });
  const { cuerpo: conversacion } = await api.pedir('POST', '/conversaciones', { token: t, cuerpo: { clienteId: ana.id } });
  await api.pedir('POST', `/conversaciones/${conversacion.id}/mensajes`, { token: t, cuerpo: { texto: 'Hola' } });
  await api.pedir('POST', '/contenidos', { token: t, cuerpo: formulario({ titulo: `Nota ${CLAVE}`, tipo: 'texto', texto: 'algo' }) });
  await api.pedir('POST', '/contenidos', { token: t, cuerpo: formulario({ titulo: 'Logo', tipo: 'imagen' }, PNG) });

  // B le comparte un contenido a A.
  const { cuerpo: deB } = await api.pedir('POST', '/contenidos', { token: B.token, cuerpo: formulario({ titulo: `Informe ${CLAVE}`, tipo: 'texto', texto: 'x' }) });
  await api.pedir('POST', `/contenidos/${deB.id}/compartir`, { token: B.token, cuerpo: { usuarioIds: [A.usuario.id] } });
});

after(async () => {
  await api.cerrar();
  // Deja la configuración del sitio y los temas como estaban.
  await Configuracion.update(
    { nombreSitio: configuracionOriginal.nombreSitio, temaActivoId: configuracionOriginal.temaActivoId },
    { where: { id: 1 } }
  );
  await Tema.update({ activo: false }, { where: {} });
  await Tema.update({ activo: true }, { where: { id: configuracionOriginal.temaActivoId } });
  await limpiar([A.email, B.email, C.email, admin.email]);
});

test('dashboard: cuenta solo lo del usuario y devuelve datos crudos', async () => {
  assert.equal((await api.pedir('GET', '/dashboard')).estado, 401);

  const { estado, cuerpo } = await api.pedir('GET', '/dashboard', { token: A.token });
  assert.equal(estado, 200);
  assert.deepEqual(cuerpo.metricas, {
    clientes: { total: 2, esteMes: 2, activos: 1 },
    conversaciones: { total: 1, abiertas: 1, cerradas: 0 },
    contenidos: { total: 2, textos: 1, archivos: 1 },
    compartidosConmigo: 1,
    mensajes: 1,
  });

  // Actividad: los cuatro tipos de evento, ordenados del más nuevo al más viejo, como máximo 6.
  const tipos = new Set(cuerpo.actividad.map((e) => e.tipo));
  for (const tipo of ['cliente', 'conversacion', 'contenido', 'compartido']) assert.ok(tipos.has(tipo), tipo);
  assert.ok(cuerpo.actividad.length <= 6);
  const fechas = cuerpo.actividad.map((e) => new Date(e.fecha).getTime());
  assert.deepEqual(fechas, [...fechas].sort((x, y) => y - x));
  const compartido = cuerpo.actividad.find((e) => e.tipo === 'compartido');
  assert.equal(compartido.detalle, B.usuario.nombre);

  // Últimos archivos: solo la imagen, con su tamaño real en bytes y sin la ruta interna.
  assert.equal(cuerpo.archivos.length, 1);
  assert.equal(cuerpo.archivos[0].extension, 'png');
  assert.equal(cuerpo.archivos[0].tamanio, PNG.length);
  assert.equal(cuerpo.archivos[0].rutaArchivo, undefined);

  // C no tiene nada.
  const deC = await api.pedir('GET', '/dashboard', { token: C.token });
  assert.equal(deC.cuerpo.metricas.clientes.total, 0);
  assert.deepEqual(deC.cuerpo.actividad, []);
});

test('dashboard: un contenido ocultado por el admin deja de contarse', async () => {
  const { cuerpo: mios } = await api.pedir('GET', '/contenidos', { token: A.token });
  const logo = mios.find((c) => c.titulo === 'Logo');
  await api.pedir('PATCH', `/contenidos/${logo.id}/estado`, { token: admin.token, cuerpo: { estado: 'oculto' } });

  const { cuerpo } = await api.pedir('GET', '/dashboard', { token: A.token });
  assert.deepEqual(cuerpo.metricas.contenidos, { total: 1, textos: 1, archivos: 0 });
  assert.deepEqual(cuerpo.archivos, []);

  await api.pedir('PATCH', `/contenidos/${logo.id}/estado`, { token: admin.token, cuerpo: { estado: 'visible' } });
});

test('búsqueda: encuentra lo propio y lo compartido; usuarios solo si es admin', async () => {
  assert.deepEqual((await api.pedir('GET', '/busqueda?q=z', { token: A.token })).cuerpo, { resultados: [] });

  const { estado, cuerpo } = await api.pedir('GET', `/busqueda?q=${CLAVE}`, { token: A.token });
  assert.equal(estado, 200);
  const porTipo = Object.groupBy(cuerpo.resultados, (r) => r.tipo);
  assert.equal(porTipo.cliente?.[0].titulo, `Ana ${CLAVE}`);
  assert.equal(porTipo.contenido?.[0].titulo, `Nota ${CLAVE}`);
  assert.equal(porTipo.compartido?.[0].titulo, `Informe ${CLAVE}`);
  // A es usuaria común: aunque su propio nombre contiene la clave, no ve usuarios.
  assert.equal(porTipo.usuario, undefined);

  const comoAdmin = await api.pedir('GET', `/busqueda?q=${CLAVE}`, { token: admin.token });
  const usuarios = comoAdmin.cuerpo.resultados.filter((r) => r.tipo === 'usuario');
  assert.deepEqual(usuarios.map((u) => u.id), [A.usuario.id]);
  // Y el admin no ve los clientes ni los contenidos de A: la búsqueda es de lo propio.
  assert.ok(comoAdmin.cuerpo.resultados.every((r) => r.tipo === 'usuario'));

  // C no encuentra nada de A, y "%%" busca el texto "%%", no "cualquier cosa".
  assert.deepEqual((await api.pedir('GET', `/busqueda?q=${CLAVE}`, { token: C.token })).cuerpo.resultados, []);
  assert.deepEqual((await api.pedir('GET', '/busqueda?q=%25%25', { token: A.token })).cuerpo.resultados, []);
});

test('configuración: se lee sin sesión; solo el admin la cambia, y con datos válidos', async () => {
  const publica = await api.pedir('GET', '/configuracion');
  assert.equal(publica.estado, 200);
  assert.equal(typeof publica.cuerpo.nombreSitio, 'string');
  assert.ok(publica.cuerpo.temaActivo.archivoCss);

  const otroTema = temas.find((t) => t.id !== publica.cuerpo.temaActivo.id);
  const valido = { nombreSitio: 'Kora Prueba', temaActivoId: otroTema.id };
  assert.equal((await api.pedir('PUT', '/configuracion', { cuerpo: valido })).estado, 401);
  assert.equal((await api.pedir('PUT', '/configuracion', { token: A.token, cuerpo: valido })).estado, 403);

  const invalidos = [
    { ...valido, nombreSitio: '  ' },
    { ...valido, nombreSitio: 'x'.repeat(101) },
    { ...valido, temaActivoId: 999999 },
    { ...valido, temaActivoId: 'abc' },
    { nombreSitio: 'Kora' },
  ];
  for (const cuerpo of invalidos) {
    assert.equal((await api.pedir('PUT', '/configuracion', { token: admin.token, cuerpo })).estado, 400, JSON.stringify(cuerpo));
  }

  const { estado, cuerpo } = await api.pedir('PUT', '/configuracion', { token: admin.token, cuerpo: { ...valido, nombreSitio: '  Kora Prueba ' } });
  assert.equal(estado, 200);
  assert.equal(cuerpo.nombreSitio, 'Kora Prueba');
  assert.equal(cuerpo.temaActivo.id, otroTema.id);
  // La transacción dejó un único tema marcado como activo, y es el elegido.
  const activos = await Tema.findAll({ where: { activo: true } });
  assert.deepEqual(activos.map((t) => t.id), [otroTema.id]);
});

test('temas: cada usuario elige el suyo sin afectar a los demás, y null vuelve al del sitio', async () => {
  const lista = await api.pedir('GET', '/temas', { token: C.token });
  assert.equal(lista.estado, 200);
  assert.equal(lista.cuerpo.length, temas.length);

  const delSitio = (await api.pedir('GET', '/configuracion')).cuerpo.temaActivo;
  const inicial = await api.pedir('GET', '/temas/mio', { token: C.token });
  assert.deepEqual(inicial.cuerpo, { tema: delSitio, esPersonal: false });

  for (const temaId of [undefined, 'abc', 0, 999999]) {
    assert.equal((await api.pedir('PUT', '/temas/mio', { token: C.token, cuerpo: { temaId } })).estado, 400, String(temaId));
  }

  const otro = temas.find((t) => t.id !== delSitio.id);
  const elegido = await api.pedir('PUT', '/temas/mio', { token: C.token, cuerpo: { temaId: otro.id } });
  assert.equal(elegido.estado, 200);
  assert.deepEqual(elegido.cuerpo, { tema: { id: otro.id, nombre: otro.nombre, archivoCss: otro.archivoCss }, esPersonal: true });

  // B no eligió nada: sigue con el del sitio.
  assert.equal((await api.pedir('GET', '/temas/mio', { token: B.token })).cuerpo.esPersonal, false);

  const vuelta = await api.pedir('PUT', '/temas/mio', { token: C.token, cuerpo: { temaId: null } });
  assert.deepEqual(vuelta.cuerpo, { tema: delSitio, esPersonal: false });
});
