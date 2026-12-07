// Último paso de la instalación: con la base ya preparada (tablas, temas y configuración), guarda
// el nombre del sitio y el tema elegidos, crea el administrador y marca el sitio como instalado.
// La usa scripts/instalar.js, que es el que le pregunta los datos a quien instala.
const { sequelize, Usuario, Tema, Configuracion } = require('../models');
const { hashear } = require('../utils/contrasena');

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
  });
}

module.exports = { instalarSitio };
