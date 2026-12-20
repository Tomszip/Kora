// Signo "?" que, al pasar el mouse, al tocarlo (celular) o al llegar con Tab, muestra un cartel con
// la explicación de un campo.
//
// El cartel se dibuja con createPortal directamente en <body>, no al lado del signo. Motivo: las
// tarjetas son de vidrio (backdrop-filter), y un elemento con backdrop-filter "atrapa" a los
// position: fixed de adentro; además, un cartel oculto pero presente al borde de la pantalla
// generaba scroll horizontal. En <body> y con coordenadas de pantalla, nunca se corta ni se sale.
//
// Accesibilidad: el texto está siempre en el HTML (oculto con hidden cuando no se ve) y el botón lo
// referencia con aria-describedby, así un lector de pantalla lo lee. Va AL LADO del <label> y no
// adentro: un botón dentro de un label es HTML inválido.
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MITAD_CARTEL = 138; // la mitad del ancho máximo del cartel (260 px) más un margen

export default function Ayuda({ texto, etiqueta = 'Más información' }) {
  const id = useId();
  const botonRef = useRef(null);
  const [posicion, setPosicion] = useState(null); // null = oculto

  function mostrar() {
    const caja = botonRef.current.getBoundingClientRect();
    // Centrado sobre el signo, pero sin salirse de la pantalla por los costados.
    const x = Math.min(Math.max(caja.left + caja.width / 2, MITAD_CARTEL), window.innerWidth - MITAD_CARTEL);
    setPosicion({ x, y: caja.top - 8, flecha: caja.left + caja.width / 2 - x });
  }
  const ocultar = () => setPosicion(null);

  // Si se hace scroll con el cartel abierto, el signo se mueve: el cartel se cierra.
  useEffect(() => {
    if (!posicion) return;
    window.addEventListener('scroll', ocultar, true);
    return () => window.removeEventListener('scroll', ocultar, true);
  }, [posicion]);

  return (
    <span className="k-ayuda">
      <button
        ref={botonRef}
        type="button"
        className="k-ayuda-boton"
        aria-label={etiqueta}
        aria-describedby={id}
        onMouseEnter={mostrar}
        onMouseLeave={ocultar}
        onFocus={mostrar}
        onBlur={ocultar}
        onClick={mostrar}
      >
        <i className="bi bi-question-circle" aria-hidden="true" />
      </button>
      {createPortal(
        <span
          role="tooltip"
          id={id}
          className="k-cartel k-cartel-ayuda"
          hidden={!posicion}
          style={posicion ? { left: posicion.x, top: posicion.y, '--flecha': `${posicion.flecha}px` } : undefined}
        >
          {texto}
        </span>,
        document.body,
      )}
    </span>
  );
}
