// Punto de entrada de los modelos: los importa todos y declara sus relaciones. Las asociaciones
// tienen que vivir en un solo lugar porque cada una necesita los dos modelos ya definidos; si cada
// archivo importara al otro se formaría un ciclo de require.
//
// Cada relación se declara de los dos lados (hasMany + belongsTo) para poder navegarla en ambos
// sentidos con "include": los clientes de un usuario, o el dueño de un cliente.
// onDelete replica las reglas del esquema de PW1: CASCADE borra lo que depende del registro (los
// clientes de un usuario borrado); SET NULL lo conserva sin referencia (un contenido cuya
// categoría se eliminó queda "sin categoría").
const sequelize = require('../db/conexion');
const Tema = require('./Tema');
const Usuario = require('./Usuario');
const Categoria = require('./Categoria');
const Contenido = require('./Contenido');
const ContenidoCompartido = require('./ContenidoCompartido');
const Configuracion = require('./Configuracion');
const Cliente = require('./Cliente');
const Conversacion = require('./Conversacion');
const Mensaje = require('./Mensaje');

// Tema preferido de cada usuario (opcional).
Tema.hasMany(Usuario, { foreignKey: 'temaPreferidoId', onDelete: 'SET NULL' });
Usuario.belongsTo(Tema, { foreignKey: 'temaPreferidoId', as: 'temaPreferido' });

// Tema por defecto del sitio. RESTRICT: la base no deja borrar el tema que está en uso.
Tema.hasMany(Configuracion, { foreignKey: 'temaActivoId', onDelete: 'RESTRICT' });
Configuracion.belongsTo(Tema, { foreignKey: 'temaActivoId', as: 'temaActivo' });

// Contenidos: su autor y su categoría.
Usuario.hasMany(Contenido, { foreignKey: 'usuarioId', onDelete: 'CASCADE' });
Contenido.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'autor' });
Categoria.hasMany(Contenido, { foreignKey: 'categoriaId', onDelete: 'SET NULL' });
Contenido.belongsTo(Categoria, { foreignKey: 'categoriaId', as: 'categoria' });

// Compartir: N:M entre contenidos y usuarios destinatarios, a través de la tabla intermedia.
// belongsToMany permite pedir "los destinatarios de este contenido" en una sola consulta; las
// relaciones directas con la tabla intermedia permiten leer y actualizar el campo "leido".
// uniqueKey le pone nombre al índice único que esta asociación crea sobre (contenido, usuario).
Contenido.belongsToMany(Usuario, {
  through: ContenidoCompartido,
  foreignKey: 'contenidoId',
  otherKey: 'usuarioId',
  as: 'destinatarios',
  uniqueKey: 'uq_compartido_contenido_usuario',
});
Usuario.belongsToMany(Contenido, {
  through: ContenidoCompartido,
  foreignKey: 'usuarioId',
  otherKey: 'contenidoId',
  as: 'compartidosConmigo',
  uniqueKey: 'uq_compartido_contenido_usuario',
});
Contenido.hasMany(ContenidoCompartido, { foreignKey: 'contenidoId', as: 'comparticiones', onDelete: 'CASCADE' });
ContenidoCompartido.belongsTo(Contenido, { foreignKey: 'contenidoId', as: 'contenido' });
Usuario.hasMany(ContenidoCompartido, { foreignKey: 'usuarioId', onDelete: 'CASCADE' });
ContenidoCompartido.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'destinatario' });

// Clientes de cada usuario.
Usuario.hasMany(Cliente, { foreignKey: 'usuarioId', onDelete: 'CASCADE' });
Cliente.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'duenio' });

// Conversaciones: con qué cliente y de qué usuario.
Cliente.hasMany(Conversacion, { foreignKey: 'clienteId', onDelete: 'CASCADE' });
Conversacion.belongsTo(Cliente, { foreignKey: 'clienteId', as: 'cliente' });
Usuario.hasMany(Conversacion, { foreignKey: 'usuarioId', onDelete: 'CASCADE' });
Conversacion.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

// Mensajes de cada conversación.
Conversacion.hasMany(Mensaje, { foreignKey: 'conversacionId', as: 'mensajes', onDelete: 'CASCADE' });
Mensaje.belongsTo(Conversacion, { foreignKey: 'conversacionId', as: 'conversacion' });

module.exports = {
  sequelize,
  Tema,
  Usuario,
  Categoria,
  Contenido,
  ContenidoCompartido,
  Configuracion,
  Cliente,
  Conversacion,
  Mensaje,
};
