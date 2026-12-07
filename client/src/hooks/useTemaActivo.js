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
  const archivo =
    (hayToken && miTema?.esPersonal && miTema.tema?.archivoCss) || configuracion?.temaActivo?.archivoCss;

  // useEffect corre DESPUÉS de dibujar, y solo cuando cambia algo de la lista de dependencias
  // ([archivo]). Tocar el <head> es un "efecto secundario": no es parte de lo que el componente
  // dibuja, por eso va acá y no en el cuerpo del componente.
  useEffect(() => {
    if (!archivo) return;
    let link = document.getElementById('tema-activo');
    if (!link) {
      link = document.createElement('link');
      link.id = 'tema-activo';
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    const ruta = `/temas/${archivo}`;
    // Volver a asignar el mismo href haría que el navegador baje otra vez la hoja y parpadee.
    if (link.getAttribute('href') !== ruta) link.setAttribute('href', ruta);
  }, [archivo]);

  const nombreSitio = configuracion?.nombreSitio;
  useEffect(() => {
    if (nombreSitio) document.title = nombreSitio;
  }, [nombreSitio]);
}
