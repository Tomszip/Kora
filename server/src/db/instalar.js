// Último paso de la instalación: con la base ya preparada (tablas, temas y configuración), guarda
// el nombre del sitio y el tema elegidos, crea el administrador y marca el sitio como instalado.
// La usa scripts/instalar.js, que es el que le pregunta los datos a quien instala.
const { sequelize, Usuario, Tema, Configuracion, Categoria } = require('../models');
const { hashear } = require('../utils/contrasena');

// Categorías con las que arranca un sitio nuevo, para que el formulario de subida no aparezca vacío.
// Son solo un punto de partida: el admin las puede editar o borrar desde la pantalla Categorías.
const CATEGORIAS_DE_EJEMPLO = [
  { nombre: 'Precios', descripcion: 'Listas de precios, presupuestos y cotizaciones.' },
  { nombre: 'Marketing', descripcion: 'Folletos, imágenes de campañas y material para redes.' },
  { nombre: 'Documentos', descripcion: 'Contratos, manuales y otros archivos de trabajo.' },
];

async function instalarSitio({ nombreSitio, temaId, admin }) {
  const hash = await hashear(admin.contrasena);

  // Todo o nada: si fallara la creación del admin, no puede quedar el sitio marcado como
  // instalado (no habría con quién entrar). La transacción deshace todo si algo lanza un error.
  await sequelize.transaction(async (transaction) => {
    await Usuario.create(
      { nombre: admin.nombre, email: admin.email, contrasena: hash, rol: 'admin' },
      { transaction }
    );
    await Tema.update({ activo: false }, { where: {}, transaction });
    await Tema.update({ activo: true }, { where: { id: temaId }, transaction });
    await Configuracion.update(
      { nombreSitio, temaActivoId: temaId, instalado: true },
      { where: { id: 1 }, transaction }
    );
    // ignoreDuplicates: si la base ya tenía alguna con ese nombre, la saltea en vez de fallar.
    await Categoria.bulkCreate(CATEGORIAS_DE_EJEMPLO, { ignoreDuplicates: true, transaction });
  });
}

module.exports = { instalarSitio };
