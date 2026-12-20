// Reemplaza el cartelito amarillo/gris que el navegador muestra para el atributo title por uno con
// el estilo del sitio. Hay decenas de title en los botones de íconos (Editar, Eliminar, Contraer
// menú…): en vez de cambiar cada uno, este componente se monta UNA vez en App y los atiende a todos.
//
// Cómo funciona (delegación de eventos): escucha "pointerover" en todo el documento. Cuando el
// mouse entra a un elemento con title:
//   1. le saca el title (si no, el navegador mostraría además el suyo) y lo guarda en data-k-titulo;
//   2. si el elemento no tiene otro nombre accesible, le pone ese texto en aria-label, para que un
//      lector de pantalla lo siga anunciando;
//   3. dibuja el cartel propio arriba del elemento (o abajo si no entra).
// Al salir, le devuelve el title. Con el teclado pasa lo mismo al recibir el foco.
import { useEffect, useState } from 'react';

const SEPARACION = 8;

export default function CartelesTitulo() {
  const [cartel, setCartel] = useState(null); // { texto, x, y, abajo }

  useEffect(() => {
    let actual = null;

    function mostrar(elemento) {
      const texto = elemento.getAttribute('title');
      if (!texto) return;
      ocultar();
      actual = elemento;
      elemento.dataset.kTitulo = texto;
      elemento.removeAttribute('title');
      if (!elemento.hasAttribute('aria-label') && !elemento.textContent.trim()) {
        elemento.setAttribute('aria-label', texto);
      }
      const caja = elemento.getBoundingClientRect();
      const abajo = caja.top < 44; // sin lugar arriba (por ejemplo, en la barra superior)
      setCartel({
        texto,
        // Centrado sobre el elemento, pero sin salirse de la pantalla por los costados.
        x: Math.min(Math.max(caja.left + caja.width / 2, 90), window.innerWidth - 90),
        y: abajo ? caja.bottom + SEPARACION : caja.top - SEPARACION,
        abajo,
      });
    }

    function ocultar() {
      if (actual) {
        actual.setAttribute('title', actual.dataset.kTitulo);
        delete actual.dataset.kTitulo;
        actual = null;
      }
      setCartel(null);
    }

    const alEntrar = (e) => {
      const elemento = e.target.closest?.('[title]');
      if (elemento && elemento !== actual) mostrar(elemento);
    };
    const alSalir = (e) => {
      // Solo si de verdad salió del elemento (y no pasó a un hijo suyo, como el ícono).
      if (actual && !actual.contains(e.relatedTarget)) ocultar();
    };
    const alFoco = (e) => {
      if (e.target.matches?.(':focus-visible') && e.target.hasAttribute?.('title')) mostrar(e.target);
    };
    const alPerderFoco = (e) => { if (e.target === actual) ocultar(); };

    document.addEventListener('pointerover', alEntrar);
    document.addEventListener('pointerout', alSalir);
    document.addEventListener('focusin', alFoco);
    document.addEventListener('focusout', alPerderFoco);
    // Un clic, el scroll o cambiar de pantalla mueven el elemento: el cartel se va.
    document.addEventListener('pointerdown', ocultar);
    window.addEventListener('scroll', ocultar, true);
    return () => {
      ocultar();
      document.removeEventListener('pointerover', alEntrar);
      document.removeEventListener('pointerout', alSalir);
      document.removeEventListener('focusin', alFoco);
      document.removeEventListener('focusout', alPerderFoco);
      document.removeEventListener('pointerdown', ocultar);
      window.removeEventListener('scroll', ocultar, true);
    };
  }, []);

  if (!cartel) return null;
  return (
    <div
      className={`k-cartel ${cartel.abajo ? 'abajo' : ''}`}
      role="presentation" // el texto ya lo anuncia el aria-label o el contenido del elemento
      style={{ left: cartel.x, top: cartel.y }}
    >
      {cartel.texto}
    </div>
  );
}
