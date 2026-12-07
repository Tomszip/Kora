// Funciones de formato para mostrar datos. La API devuelve datos crudos (fechas ISO, números,
// "activo") y decidir cómo se ven es tarea del frontend.

// Iniciales para los avatares: dos si hay nombre y apellido, una si no. Array.from toma caracteres
// reales (un emoji no se corta a la mitad, como pasaba con charAt).
export function iniciales(nombre = '') {
  const partes = nombre.trim().split(/\s+/).slice(0, 2);
  return partes.map((p) => Array.from(p)[0] || '').join('').toUpperCase() || 'U';
}

// Una sola inicial (avatares chicos de listas y tablas).
export function inicial(nombre = '') {
  return (Array.from(nombre.trim())[0] || '?').toUpperCase();
}

// Intl es la API de internacionalización que trae el navegador: formatea números y fechas según
// el idioma y el país ("es-AR" → punto de miles, coma decimal, día/mes/año). En PW1 esto lo hacía
// PHP con number_format() y date(); ahora la API manda el dato crudo y se formatea acá.
const moneda = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const numero = new Intl.NumberFormat('es-AR');

export function formatearMoneda(valor) {
  return valor === null || valor === undefined ? '' : moneda.format(valor);
}

export function formatearNumero(valor) {
  return numero.format(valor ?? 0);
}

// "2026-03-05" (fecha sin hora, como ultimoContacto) → "05/03/2026". Se corta el texto en vez de
// usar new Date(): un Date de "2026-03-05" se interpreta en UTC y en Argentina daría el día 4.
// Si en cambio trae hora (fechaCreacion, en UTC), se convierte a hora argentina: cortar el texto
// mostraría el día equivocado para algo creado a las 22 hs.
const soloFecha = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires',
});
export function formatearFechaCorta(fecha) {
  if (!fecha) return '';
  const texto = String(fecha);
  if (texto.length > 10) return soloFecha.format(new Date(texto));
  const [anio, mes, dia] = texto.split('-');
  return `${dia}/${mes}/${anio}`;
}

// Fecha con hora (ISO que manda la API) → "5 mar 2026, 14:30" en hora argentina.
const fechaHora = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  timeZone: 'America/Argentina/Buenos_Aires',
});
export function formatearFechaHora(fecha) {
  return fecha ? fechaHora.format(new Date(fecha)) : '';
}

// "hace 5 minutos", "hace 2 días"... Intl.RelativeTimeFormat arma la frase en español.
const relativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });
const UNIDADES = [
  ['year', 365 * 24 * 3600], ['month', 30 * 24 * 3600], ['week', 7 * 24 * 3600],
  ['day', 24 * 3600], ['hour', 3600], ['minute', 60],
];
export function tiempoRelativo(fecha) {
  if (!fecha) return '';
  const segundos = (new Date(fecha).getTime() - Date.now()) / 1000;
  for (const [unidad, enSegundos] of UNIDADES) {
    if (Math.abs(segundos) >= enSegundos) return relativo.format(Math.round(segundos / enSegundos), unidad);
  }
  return 'recién';
}

// 2048 → "2 KB". null (archivo que ya no está en disco) → '' en vez de un tamaño inventado.
export function formatearTamanio(bytes) {
  if (bytes === null || bytes === undefined) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

// Hora estilo app de mensajes: "14:05" si es de hoy, "ayer", o "03/12/2026" si es más vieja.
// Se compara el día en hora argentina (en-CA da AAAA-MM-DD, fácil de comparar como texto).
const diaArgentina = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
const soloHora = new Intl.DateTimeFormat('es-AR', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires',
});
export function horaDeChat(fecha) {
  if (!fecha) return '';
  const d = new Date(fecha);
  const dia = diaArgentina.format(d);
  if (dia === diaArgentina.format(new Date())) return soloHora.format(d);
  if (dia === diaArgentina.format(new Date(Date.now() - 24 * 3600 * 1000))) return 'ayer';
  return formatearFechaCorta(fecha);
}

// Hora de un mensaje dentro del chat: solo la hora si es de hoy; si no, fecha y hora.
export function horaDeMensaje(fecha) {
  if (!fecha) return '';
  const d = new Date(fecha);
  return diaArgentina.format(d) === diaArgentina.format(new Date()) ? soloHora.format(d) : formatearFechaHora(fecha);
}
