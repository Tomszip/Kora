// Funciones de formato para mostrar datos. La API devuelve datos crudos (fechas ISO, números,
// "activo") y decidir cómo se ven es tarea del frontend.

// Iniciales para los avatares: dos si hay nombre y apellido, una si no. Array.from toma caracteres
// reales (un emoji no se corta a la mitad, como pasaba con charAt).
export function iniciales(nombre = '') {
  const partes = nombre.trim().split(/\s+/).slice(0, 2);
  return partes.map((p) => Array.from(p)[0] || '').join('').toUpperCase() || 'U';
}
