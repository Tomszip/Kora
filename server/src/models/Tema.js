const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Estilos disponibles (la consigna pide que el admin los gestione). El frontend carga el archivo
// CSS que corresponda; el backend solo sabe su nombre.
const Tema = sequelize.define('temas', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  nombre: { type: DataTypes.STRING(50), allowNull: false, unique: 'uq_temas_nombre' },
  archivoCss: { type: DataTypes.STRING(150), allowNull: false },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
});

module.exports = Tema;
