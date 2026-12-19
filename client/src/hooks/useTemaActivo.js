// Hook propio: aplica el tema que corresponde y pone el nombre del sitio como título de la pestaña.
// Un hook es una función que usa otros hooks (acá useSelector y useEffect) para reutilizar lógica
// entre componentes. Por convención su nombre empieza con "use".
import { useEffect } from 'react';
import { useSelector } from 'react-redux';

export function useTemaActivo() {
  const configuracion = useSelector((s) => s.sitio.configuracion);
  const miTema = useSelector((s) => s.sitio.miTema);
  const hayToken = useSelector((s) => Boolean(s.sesion.token));

  // Mismo criterio que PW1: el tema personal pisa al del sitio, y sin sesión se ve el del sitio.
  // Con sesión, mientras todavía no se sabe el tema personal (miTema null) no se cambia nada: si
  // no, al recargar se aplicaría un instante el del sitio y después el personal (dos cambios).
  const esperandoMiTema = hayToken && miTema === null;
  const archivo = esperandoMiTema
    ? null
    : (hayToken && miTema?.esPersonal && miTema.tema?.archivoCss) || configuracion?.temaActivo?.archivoCss;

  // useEffect corre DESPUÉS de dibujar, y solo cuando cambia algo de la lista de dependencias
  // ([archivo]). Tocar el <head> es un "efecto secundario": no es parte de lo que el componente
  // dibuja, por eso va acá y no en el cuerpo del componente.
  useEffect(() => {
    if (archivo) aplicarTema(`/temas/${archivo}`);
  }, [archivo]);

  const nombreSitio = configuracion?.nombreSitio;
  useEffect(() => {
    if (nombreSitio) document.title = nombreSitio;
  }, [nombreSitio]);
}

// Cambia la hoja del tema sin parpadeo y con un fundido.
//
// Las hojas de tema van en el <body>: así quedan siempre después de los estilos de la app (que
// definen los colores por defecto) y, con la misma especificidad, gana la que viene después.
//
// El problema de cambiar el href del <link> en el lugar: el navegador descarta la hoja vieja antes
// de bajar la nueva, y por un instante la página queda con los colores por defecto (el parpadeo).
// Por eso:
//   1. Se crea un <link> nuevo con media="print": el navegador lo baja pero no lo aplica.
//   2. Cuando terminó de cargar (onload), se hace el cambio de una sola vez: el nuevo pasa a
//      media="all" y se quita el viejo.
//   3. Ese cambio va dentro de document.startViewTransition (View Transitions API): el navegador
//      saca una "foto" de la pantalla, aplica el cambio y funde la foto vieja con la nueva. Un
//      degradé no se puede animar con transition de CSS, pero así sí se ve el fundido. Si el
//      navegador no la soporta, el cambio es directo (sin parpadeo igual).
// Al final se avisa con el evento "kora:tema", que escuchan las ondas del fondo para tomar los
// colores nuevos.
let pedidoActual = null;

function aplicarTema(ruta) {
  const actual = document.getElementById('tema-activo');
  if (actual?.getAttribute('href') === ruta) {
    // Si había otro tema bajándose, se cancela: el que se pide ahora es el que ya está puesto.
    pedidoActual?.remove();
    pedidoActual = null;
    // Ya estaba (lo puso index.html): igual se avisa, para que las ondas lean sus colores.
    if (actual.sheet) avisarCambio();
    else actual.addEventListener('load', avisarCambio, { once: true });
    return;
  }

  // Primera carga: no hay nada que fundir, se pone la hoja y listo.
  if (!actual) {
    const link = crearLink(ruta, 'all');
    link.id = 'tema-activo';
    link.addEventListener('load', avisarCambio, { once: true });
    document.body.appendChild(link);
    return;
  }

  // Si se cambia de tema dos veces seguidas, gana el último pedido.
  pedidoActual?.remove();
  const nuevo = crearLink(ruta, 'print');
  pedidoActual = nuevo;

  nuevo.addEventListener('load', () => {
    if (pedidoActual !== nuevo) return;
    pedidoActual = null;
    const cambiar = () => {
      nuevo.media = 'all';
      document.getElementById('tema-activo')?.remove();
      nuevo.id = 'tema-activo';
      avisarCambio();
    };
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !sinMovimiento) document.startViewTransition(cambiar);
    else cambiar();
  }, { once: true });
  // Si la hoja no se pudo bajar, se queda el tema que estaba.
  nuevo.addEventListener('error', () => { nuevo.remove(); if (pedidoActual === nuevo) pedidoActual = null; }, { once: true });

  // En el <body>, igual que en index.html: después de todos los estilos de la app.
  document.body.appendChild(nuevo);
}

function crearLink(ruta, media) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.media = media;
  link.href = ruta;
  return link;
}

function avisarCambio() {
  // Se recuerda para la próxima carga (lo lee un script de index.html antes de React).
  try {
    localStorage.setItem('kora.tema', document.getElementById('tema-activo')?.getAttribute('href') ?? '');
  } catch {
    // Sin localStorage no pasa nada: solo se pierde el arranque sin destello.
  }
  window.dispatchEvent(new Event('kora:tema'));
}
