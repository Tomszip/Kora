const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Fila única (id = 1) con los datos del sitio que define el instalador y después edita el admin.
const Configuracion = sequelize.define('configuracion', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  nombreSitio: { type: DataTypes.STRING(100), allowNull: false },
  temaActivoId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  // Queda en false hasta que el instalador crea el administrador; mientras tanto el frontend
  // manda a la pantalla de instalación.
  instalado: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
});

module.exports = Configuracion;
