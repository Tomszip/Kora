const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Categorías de contenido, administradas por el admin.
const Categoria = sequelize.define('categorias', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  nombre: { type: DataTypes.STRING(80), allowNull: false, unique: 'uq_categorias_nombre' },
  descripcion: { type: DataTypes.STRING(255), allowNull: true },
});

module.exports = Categoria;
