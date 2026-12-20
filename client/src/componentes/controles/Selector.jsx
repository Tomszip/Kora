// Lista desplegable con el estilo del sitio. Reemplaza al <select> del navegador, que en cada
// sistema operativo se dibuja distinto y no se puede estilizar por dentro (la lista que se abre la
// pinta el sistema).
//
// Tiene el MISMO contrato que un <select>: recibe name y value, y onChange recibe un objeto con
// target.name y target.value (siempre texto, como el nativo). Así se cambió en cada formulario sin
// tocar sus manejadores.
//
//   opciones    → [{ valor, texto }]
//   placeholder → texto cuando value no coincide con ninguna opción (por ejemplo, "Elegí un cliente…")
//   chico       → versión baja, para las barras de filtros
//
// Accesibilidad (patrón "combobox" de WAI-ARIA): el botón anuncia que abre una lista, las flechas
// recorren las opciones, Enter o Espacio eligen, Escape cierra e Inicio/Fin van a los extremos.
import { useEffect, useId, useRef, useState } from 'react';

export default function Selector({
  id, name, value, onChange, opciones, placeholder = '', disabled = false, chico = false,
  autoFocus = false, className = '', ...resto
}) {
  const [abierto, setAbierto] = useState(false);
  const [resaltado, setResaltado] = useState(-1);
  const cajaRef = useRef(null);
  const botonRef = useRef(null);
  const listaId = useId();

  const indiceActual = opciones.findIndex((o) => String(o.valor) === String(value ?? ''));
  const actual = opciones[indiceActual];

  // Clic afuera: se cierra. El listener existe solo mientras la lista está abierta.
  useEffect(() => {
    if (!abierto) return;
    const alClic = (e) => { if (!cajaRef.current?.contains(e.target)) setAbierto(false); };
    document.addEventListener('mousedown', alClic);
    return () => document.removeEventListener('mousedown', alClic);
  }, [abierto]);

  // Con el teclado, la opción resaltada siempre queda a la vista (en listas largas hay scroll).
  useEffect(() => {
    if (abierto && resaltado >= 0) document.getElementById(`${listaId}-${resaltado}`)?.scrollIntoView({ block: 'nearest' });
  }, [abierto, resaltado, listaId]);

  function abrir() {
    setResaltado(indiceActual >= 0 ? indiceActual : 0);
    setAbierto(true);
  }

  function elegir(indice) {
    const opcion = opciones[indice];
    setAbierto(false);
    botonRef.current?.focus();
    if (opcion && String(opcion.valor) !== String(value ?? '')) {
      onChange({ target: { name, value: String(opcion.valor) } });
    }
  }

  function alTeclear(e) {
    const ultimo = opciones.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!abierto) abrir(); else setResaltado((i) => Math.min(i + 1, ultimo));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!abierto) abrir(); else setResaltado((i) => Math.max(i - 1, 0));
        break;
      case 'Home':
        if (abierto) { e.preventDefault(); setResaltado(0); }
        break;
      case 'End':
        if (abierto) { e.preventDefault(); setResaltado(ultimo); }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (abierto) elegir(resaltado); else abrir();
        break;
      case 'Escape':
        // stopPropagation: que Escape cierre la lista y no, además, el panel que la contiene.
        if (abierto) { e.preventDefault(); e.stopPropagation(); setAbierto(false); }
        break;
      case 'Tab':
        setAbierto(false);
        break;
      default:
    }
  }

  return (
    <div ref={cajaRef} className={`k-selector ${chico ? 'chico' : ''} ${abierto ? 'abierto' : ''} ${className}`}>
      <button
        ref={botonRef}
        id={id}
        type="button"
        className="k-selector-boton"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={listaId}
        aria-activedescendant={abierto && resaltado >= 0 ? `${listaId}-${resaltado}` : undefined}
        disabled={disabled}
        autoFocus={autoFocus}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={alTeclear}
        {...resto}
      >
        <span className={`text-truncate ${actual ? '' : 'k-selector-vacio'}`}>{actual ? actual.texto : placeholder}</span>
        <i className="bi bi-chevron-down k-selector-flecha" aria-hidden="true" />
      </button>

      {abierto && (
        <ul className="k-selector-lista" role="listbox" id={listaId}>
          {opciones.map((o, i) => (
            <li
              key={o.valor}
              id={`${listaId}-${i}`}
              role="option"
              aria-selected={i === indiceActual}
              className={`k-selector-opcion ${i === resaltado ? 'resaltada' : ''} ${i === indiceActual ? 'elegida' : ''}`}
              onMouseEnter={() => setResaltado(i)}
              // mousedown sin preventDefault le sacaría el foco al botón antes del clic.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => elegir(i)}
            >
              <span className="flex-grow-1">{o.texto}</span>
              {i === indiceActual && <i className="bi bi-check2" aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
