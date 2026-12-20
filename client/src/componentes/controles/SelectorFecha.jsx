// Selector de fecha con el estilo del sitio. Reemplaza al <input type="date">, cuyo calendario lo
// dibuja el navegador (en Chrome, con colores y letra propios que no siguen al tema).
//
// El valor es texto "AAAA-MM-DD", el mismo formato del input nativo y el que espera el backend.
// Mismo contrato que un input: name, value y onChange con target.name / target.value.
//   maximo → la fecha más tardía que se puede elegir (para "último contacto": hoy)
//
// Las cuentas se hacen en UTC a propósito: así un día es siempre un día y el cambio de horario o la
// zona horaria de la PC nunca corren la fecha uno para atrás.
//
// Teclado (patrón "date picker dialog" de WAI-ARIA): flechas mueven el día, RePág/AvPág cambian de
// mes, Inicio/Fin van al lunes/domingo de la semana, Enter elige y Escape cierra.
import { useEffect, useId, useRef, useState } from 'react';

const DIAS_SEMANA = ['LU', 'MA', 'MI', 'JU', 'VI', 'SA', 'DO'];
const NOMBRE_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const formatoMes = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const desdeTexto = (t) => new Date(`${t}T00:00:00Z`);
const aTexto = (fecha) => fecha.toISOString().slice(0, 10);

function sumarDias(t, n) {
  const f = desdeTexto(t);
  f.setUTCDate(f.getUTCDate() + n);
  return aTexto(f);
}

// Sumar un mes al 31 de enero no puede dar 3 de marzo: se queda en el último día del mes destino.
function sumarMeses(t, n) {
  const f = desdeTexto(t);
  const dia = f.getUTCDate();
  f.setUTCDate(1);
  f.setUTCMonth(f.getUTCMonth() + n);
  const ultimoDia = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
  f.setUTCDate(Math.min(dia, ultimoDia));
  return aTexto(f);
}

// Las 42 casillas (6 semanas) de la grilla del mes, empezando por el lunes anterior al día 1.
function casillasDelMes(t) {
  const primero = `${t.slice(0, 7)}-01`;
  const corrimiento = (desdeTexto(primero).getUTCDay() + 6) % 7; // getUTCDay: 0 es domingo
  const inicio = sumarDias(primero, -corrimiento);
  return Array.from({ length: 42 }, (_, i) => sumarDias(inicio, i));
}

const aPantalla = (t) => t.split('-').reverse().join('/'); // 2026-12-19 → 19/12/2026

export default function SelectorFecha({ id, name, value, onChange, maximo, placeholder = 'dd/mm/aaaa', ...resto }) {
  const [abierto, setAbierto] = useState(false);
  const [foco, setFoco] = useState(value || maximo); // el día con el foco del teclado
  const cajaRef = useRef(null);
  const botonRef = useRef(null);
  const grillaRef = useRef(null);
  const tituloId = useId();

  // Clic afuera: se cierra.
  useEffect(() => {
    if (!abierto) return;
    const alClic = (e) => { if (!cajaRef.current?.contains(e.target)) setAbierto(false); };
    document.addEventListener('mousedown', alClic);
    return () => document.removeEventListener('mousedown', alClic);
  }, [abierto]);

  // El foco real del navegador sigue al día "foco" (técnica de tabindex móvil: solo ese día tiene
  // tabIndex 0, así Tab entra a la grilla por el día correcto).
  useEffect(() => {
    if (abierto) grillaRef.current?.querySelector(`[data-dia="${foco}"]`)?.focus();
  }, [abierto, foco]);

  const fuera = (t) => Boolean(maximo) && t > maximo; // comparar AAAA-MM-DD como texto sirve

  // Si a la derecha no entra el panel (284 px), se abre hacia la izquierda.
  const [haciaIzquierda, setHaciaIzquierda] = useState(false);

  function abrir() {
    setFoco(value || maximo || aTexto(new Date()));
    const caja = cajaRef.current.getBoundingClientRect();
    setHaciaIzquierda(caja.left + 284 > window.innerWidth - 8);
    setAbierto(true);
  }

  function cerrar() {
    setAbierto(false);
    botonRef.current?.focus();
  }

  function elegir(t) {
    if (fuera(t)) return;
    onChange({ target: { name, value: t } });
    cerrar();
  }

  function moverFoco(nuevo) {
    // El teclado no puede pasar del máximo.
    setFoco(fuera(nuevo) ? maximo : nuevo);
  }

  function alTeclearGrilla(e) {
    const dia = (desdeTexto(foco).getUTCDay() + 6) % 7;
    const acciones = {
      ArrowLeft: () => moverFoco(sumarDias(foco, -1)),
      ArrowRight: () => moverFoco(sumarDias(foco, 1)),
      ArrowUp: () => moverFoco(sumarDias(foco, -7)),
      ArrowDown: () => moverFoco(sumarDias(foco, 7)),
      PageUp: () => moverFoco(sumarMeses(foco, -1)),
      PageDown: () => moverFoco(sumarMeses(foco, 1)),
      Home: () => moverFoco(sumarDias(foco, -dia)),
      End: () => moverFoco(sumarDias(foco, 6 - dia)),
    };
    if (acciones[e.key]) {
      e.preventDefault();
      acciones[e.key]();
    }
  }

  function alTeclearPanel(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cerrar();
    }
  }

  const hoy = maximo || aTexto(new Date());
  const mesVisible = foco.slice(0, 7);
  const proximoMesFuera = Boolean(maximo) && `${sumarMeses(`${mesVisible}-01`, 1)}` > maximo;
  const tituloMes = formatoMes.format(desdeTexto(`${mesVisible}-01`));

  return (
    <div ref={cajaRef} className={`k-fecha ${abierto ? 'abierto' : ''}`}>
      <button
        ref={botonRef}
        id={id}
        type="button"
        className="k-selector-boton"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        {...resto}
      >
        <span className={value ? '' : 'k-selector-vacio'}>{value ? aPantalla(value) : placeholder}</span>
        <i className="bi bi-calendar3 k-selector-flecha" aria-hidden="true" />
      </button>

      {abierto && (
        <div className={`k-fecha-panel ${haciaIzquierda ? 'izquierda' : ''}`} role="dialog" aria-modal="false" aria-labelledby={tituloId} onKeyDown={alTeclearPanel}>
          <div className="k-fecha-cabecera">
            <span id={tituloId} className="k-fecha-mes" aria-live="polite">{tituloMes}</span>
            <button type="button" className="btn btn-sm btn-light px-2" onClick={() => moverFoco(sumarMeses(foco, -1))} aria-label="Mes anterior">
              <i className="bi bi-chevron-left" aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-sm btn-light px-2" onClick={() => moverFoco(sumarMeses(foco, 1))} aria-label="Mes siguiente"
              disabled={proximoMesFuera}>
              <i className="bi bi-chevron-right" aria-hidden="true" />
            </button>
          </div>

          <div className="k-fecha-grilla" role="grid" aria-labelledby={tituloId} ref={grillaRef} onKeyDown={alTeclearGrilla}>
            <div role="row" className="k-fecha-fila">
              {DIAS_SEMANA.map((d) => <span key={d} role="columnheader" className="k-fecha-dia-semana">{d}</span>)}
            </div>
            {/* 42 casillas en 6 filas de 7. */}
            {[0, 1, 2, 3, 4, 5].map((semana) => (
              <div role="row" className="k-fecha-fila" key={semana}>
                {casillasDelMes(foco).slice(semana * 7, semana * 7 + 7).map((t) => {
                  const otroMes = t.slice(0, 7) !== mesVisible;
                  const clases = ['k-fecha-dia', otroMes && 'otro-mes', t === value && 'elegido', t === hoy && 'hoy']
                    .filter(Boolean).join(' ');
                  return (
                    <button
                      key={t}
                      type="button"
                      role="gridcell"
                      data-dia={t}
                      className={clases}
                      tabIndex={t === foco ? 0 : -1}
                      disabled={fuera(t)}
                      aria-selected={t === value}
                      aria-label={`${NOMBRE_DIA[desdeTexto(t).getUTCDay()]} ${aPantalla(t)}`}
                      onClick={() => elegir(t)}
                    >
                      {Number(t.slice(8))}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="k-fecha-pie">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => { onChange({ target: { name, value: '' } }); cerrar(); }}
              disabled={!value}>
              Borrar
            </button>
            <button type="button" className="btn btn-dark btn-sm" onClick={() => elegir(hoy)}>Hoy</button>
          </div>
        </div>
      )}
    </div>
  );
}
