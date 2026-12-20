// Pruebas del CRUD de /api/clientes: validaciones y, sobre todo, que nadie toque clientes ajenos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { levantarApp, datosUsuarioPrueba, limpiar } = require('./ayuda');
const { Cliente } = require('../src/models');

const cuentaA = datosUsuarioPrueba('clientesA');
const cuentaB = datosUsuarioPrueba('clientesB');
const clienteBase = { nombre: 'Ana Pérez', email: 'ana@empresa.com', telefono: '11 5555-0000', empresa: 'Acme' };
let api;
let tokenA;
let tokenB;
let idAna;

before(async () => {
  api = levantarApp();
  tokenA = (await api.pedir('POST', '/auth/registro', { cuerpo: cuentaA })).cuerpo.token;
  tokenB = (await api.pedir('POST', '/auth/registro', { cuerpo: cuentaB })).cuerpo.token;
});

after(async () => {
  await api.cerrar();
  await limpiar([cuentaA.email, cuentaB.email]);
});

test('sin token no se accede', async () => {
  assert.equal((await api.pedir('GET', '/clientes')).estado, 401);
});

// Se mandan usuarioId e id inventados para intentar asignarle el cliente a otro usuario
// ("mass assignment"). El backend los ignora: el dueño siempre sale del token.
test('alta mínima: estado "nuevo" y opcionales en null; el dueño sale del token', async () => {
  const { estado, cuerpo } = await api.pedir('POST', '/clientes', {
    token: tokenA,
    cuerpo: { ...clienteBase, usuarioId: 999999, id: 777 },
  });
  assert.equal(estado, 201);
  assert.equal(cuerpo.estado, 'nuevo');
  assert.equal(cuerpo.valorNegocios, null);
  assert.equal(cuerpo.ubicacion, null);
  assert.notEqual(cuerpo.id, 777);
  idAna = cuerpo.id;

  const guardado = await Cliente.findByPk(idAna);
  assert.notEqual(guardado.usuarioId, 999999);
});

test('alta completa: normaliza estado, redondea el valor y recorta espacios', async () => {
  const { estado, cuerpo } = await api.pedir('POST', '/clientes', {
    token: tokenA,
    cuerpo: { ...clienteBase, nombre: 'Beto', email: 'beto@empresa.com', estado: 'Activo', valorNegocios: '125000.505', ultimoContacto: '2026-02-28', ubicacion: '  CABA ' },
  });
  assert.equal(estado, 201);
  assert.equal(cuerpo.estado, 'activo');
  assert.equal(cuerpo.valorNegocios, 125000.51);
  assert.equal(cuerpo.ultimoContacto, '2026-02-28');
  assert.equal(cuerpo.ubicacion, 'CABA');
});

// Una tabla de casos: cada entrada es un cuerpo inválido distinto, y el nombre del caso aparece en
// el mensaje si alguno no da 400. "a@b.c" pasa la validación del controlador pero no la del modelo
// (validate: isEmail): prueba que la segunda barrera también responde 400 y no 500.
test('alta: rechaza cada dato inválido con 400', async () => {
  const casos = {
    'falta empresa': { ...clienteBase, empresa: '' },
    'email inválido': { ...clienteBase, email: 'nope' },
    'email que solo rechaza el modelo': { ...clienteBase, email: 'a@b.c' },
    'estado inexistente': { ...clienteBase, estado: 'vip' },
    'valor no numérico': { ...clienteBase, valorNegocios: 'mucho' },
    'valor negativo': { ...clienteBase, valorNegocios: -1 },
    'valor menor al mínimo': { ...clienteBase, valorNegocios: 999 },
    'valor gigante': { ...clienteBase, valorNegocios: 1e12 },
    'valor tipo objeto': { ...clienteBase, valorNegocios: { a: 1 } },
    '31 de febrero': { ...clienteBase, ultimoContacto: '2026-02-31' },
    'fecha futura': { ...clienteBase, ultimoContacto: '2099-01-01' },
    'nombre demasiado largo': { ...clienteBase, nombre: 'x'.repeat(101) },
    'tipos raros': { nombre: 1, email: [], telefono: {}, empresa: true },
    'sin cuerpo': undefined,
  };
  for (const [caso, cuerpo] of Object.entries(casos)) {
    const { estado } = await api.pedir('POST', '/clientes', { token: tokenA, cuerpo });
    assert.equal(estado, 400, caso);
  }
});

test('listar y obtener', async () => {
  const lista = await api.pedir('GET', '/clientes', { token: tokenA });
  assert.equal(lista.cuerpo.length, 2);
  assert.equal(lista.cuerpo[0].nombre, 'Beto', 'el más nuevo primero');

  assert.equal((await api.pedir('GET', `/clientes/${idAna}`, { token: tokenA })).cuerpo.nombre, 'Ana Pérez');
  assert.equal((await api.pedir('GET', '/clientes/abc', { token: tokenA })).estado, 400);
  assert.equal((await api.pedir('GET', '/clientes/99999999', { token: tokenA })).estado, 404);
});

// 404 y no 403: para el usuario B, el cliente de A directamente "no existe". Así ni siquiera
// puede saber qué ids están ocupados.
test('un usuario no puede ver, editar ni borrar clientes de otro', async () => {
  assert.equal((await api.pedir('GET', '/clientes', { token: tokenB })).cuerpo.length, 0);
  assert.equal((await api.pedir('GET', `/clientes/${idAna}`, { token: tokenB })).estado, 404);
  assert.equal((await api.pedir('PUT', `/clientes/${idAna}`, { token: tokenB, cuerpo: clienteBase })).estado, 404);
  assert.equal((await api.pedir('DELETE', `/clientes/${idAna}`, { token: tokenB })).estado, 404);
});

test('editar, incluso sin cambios, y rechazar datos malos', async () => {
  const cambios = { ...clienteBase, estado: 'pendiente', valorNegocios: 1000 };
  const editado = await api.pedir('PUT', `/clientes/${idAna}`, { token: tokenA, cuerpo: cambios });
  assert.equal(editado.estado, 200);
  assert.equal(editado.cuerpo.estado, 'pendiente');
  assert.equal(editado.cuerpo.valorNegocios, 1000);

  assert.equal((await api.pedir('PUT', `/clientes/${idAna}`, { token: tokenA, cuerpo: cambios })).estado, 200);
  assert.equal((await api.pedir('PUT', `/clientes/${idAna}`, { token: tokenA, cuerpo: { ...clienteBase, email: 'x' } })).estado, 400);
});

// El email no se repite dentro de una cartera (sin importar mayúsculas), pero sí entre usuarios
// distintos. Editar un cliente sin cambiarle el email no cuenta como duplicado.
test('no se repite el email de un cliente en la misma cartera', async () => {
  const repetido = await api.pedir('POST', '/clientes', {
    token: tokenA,
    cuerpo: { ...clienteBase, nombre: 'Otra Ana', email: 'ANA@empresa.com' },
  });
  assert.equal(repetido.estado, 409);
  assert.match(repetido.cuerpo.mensaje, /Ana Pérez/);

  const lista = (await api.pedir('GET', '/clientes', { token: tokenA })).cuerpo;
  const beto = lista.find((c) => c.nombre === 'Beto');
  const robado = await api.pedir('PUT', `/clientes/${beto.id}`, { token: tokenA, cuerpo: { ...clienteBase, nombre: 'Beto' } });
  assert.equal(robado.estado, 409, 'al editar tampoco se puede usar el email de otro cliente propio');

  const deOtro = await api.pedir('POST', '/clientes', { token: tokenB, cuerpo: clienteBase });
  assert.equal(deOtro.estado, 201, 'otro usuario sí puede tener un cliente con ese email');
  await api.pedir('DELETE', `/clientes/${deOtro.cuerpo.id}`, { token: tokenB });
});

test('eliminar', async () => {
  assert.equal((await api.pedir('DELETE', `/clientes/${idAna}`, { token: tokenA })).estado, 204);
  assert.equal((await api.pedir('DELETE', `/clientes/${idAna}`, { token: tokenA })).estado, 404);
  assert.equal((await api.pedir('GET', '/clientes', { token: tokenA })).cuerpo.length, 1);
});
