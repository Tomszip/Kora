// Fundido entre pantallas con la View Transitions API del navegador.
//
// document.startViewTransition(cambio) saca una "foto" de la pantalla, ejecuta el cambio y funde la
// foto vieja con la nueva. Se usa al cambiar de pantalla (menú, enlaces, buscador), al entrar
// (login → Dashboard) y al salir, y también al cambiar de tema (useTemaActivo).
//
// "tipo" queda como atributo en <html> mientras dura el fundido, para que el CSS le dé a cada caso
// su duración: el cambio de pantalla es corto y el de tema algo más largo (ver styles.css).
//
// El cambio puede ser asíncrono (devolver una promesa): el navegador espera a que termine antes de
// sacar la foto nueva. Si falla (por ejemplo, contraseña incorrecta), no hay fundido y el error
// sigue su camino: la función devuelve esa misma promesa.
//
// Sin soporte del navegador, o si el sistema pide "reducir movimiento", el cambio es directo.
export function conTransicion(cambio, tipo = 'pantalla') {
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || sinMovimiento) return Promise.resolve().then(cambio);

  const raiz = document.documentElement;
  raiz.dataset.transicion = tipo;
  const transicion = document.startViewTransition(cambio);
  transicion.finished
    .catch(() => {}) // si se saltea (otra transición empezó), no es un error
    .finally(() => { if (raiz.dataset.transicion === tipo) delete raiz.dataset.transicion; });
  return transicion.updateCallbackDone;
}
