// Fondo interactivo de las pantallas de acceso: una red de nodos que derivan despacio y se unen
// con líneas cuando están cerca. Un CRM trata de relaciones, y la red es esa idea hecha imagen.
// Es la misma animación de PW1, pasada de un componente de Angular a uno de React.
//
// - Al mover el puntero, los nodos cercanos se apartan un poco y se conectan con él (el puntero se
//   sigue con suavidad, como un resorte, no 1 a 1).
// - Al hacer clic sale una onda que empuja los nodos hacia afuera.
// - Se pausa con la pestaña oculta y respeta "reducir movimiento" (dibuja un solo cuadro quieto).
// - Los colores salen de las variables del tema activo.
//
// En React, un <canvas> animado se maneja con useRef (para llegar al elemento del DOM) y un único
// useEffect que arranca todo al montar y lo limpia al desmontar. El estado de la animación (nodos,
// puntero) vive en variables comunes dentro del efecto, NO en useState: cambia 60 veces por
// segundo y no debe hacer que React vuelva a dibujar el componente.
import { useEffect, useRef } from 'react';

const RADIO_REPULSION = 110;
const RADIO_CONEXION = 190;
const ENLACE = 120;

function aRgb(valor) {
  const hex = valor.trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

const luminancia = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

export default function RedLogin() {
  const lienzoRef = useRef(null);

  useEffect(() => {
    const lienzo = lienzoRef.current;
    const panel = lienzo.parentElement.parentElement; // el .k-auth-panel
    const ctx = lienzo.getContext('2d');
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let ancho = 0;
    let alto = 0;
    let nodos = [];
    let pulsos = [];
    let raf = 0;
    let cuadro = 0;
    let colorBase = '255,255,255';
    let colorDestacado = '255,255,255';
    const p = { x: 0, y: 0, objX: 0, objY: 0, fuerza: 0, objFuerza: 0 };

    function nuevoNodo() {
      const angulo = Math.random() * Math.PI * 2;
      const velocidad = 0.08 + Math.random() * 0.17;
      const bx = Math.cos(angulo) * velocidad;
      const by = Math.sin(angulo) * velocidad;
      return { x: Math.random() * ancho, y: Math.random() * alto, vx: bx, vy: by, bx, by, r: 1 + Math.random() * 1.4 };
    }

    // El riel es oscuro en los tres temas: las líneas van en el color del texto del riel y lo
    // destacado en el tono de marca más claro disponible.
    function leerColores() {
      const css = getComputedStyle(document.documentElement);
      const base = aRgb(css.getPropertyValue('--railInk')) || [255, 255, 255];
      const candidatos = [css.getPropertyValue('--accentLine'), css.getPropertyValue('--accent')]
        .map(aRgb)
        .filter(Boolean)
        .sort((a, b) => luminancia(b) - luminancia(a));
      const destacado = candidatos[0] && luminancia(candidatos[0]) > 0.3 ? candidatos[0] : base;
      colorBase = base.join(',');
      colorDestacado = destacado.join(',');
    }

    function medir() {
      const caja = panel.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = caja.width;
      alto = caja.height;
      lienzo.width = Math.round(ancho * dpr);
      lienzo.height = Math.round(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // La cantidad de nodos sigue al área (misma densidad en cualquier pantalla), con techo.
      const cantidad = Math.min(90, Math.max(12, Math.round((ancho * alto) / 9000)));
      nodos = Array.from({ length: cantidad }, nuevoNodo);
      leerColores();
      if (reducido) dibujar();
    }

    function actualizar() {
      // La hoja del tema puede cargar después del primer cuadro: los colores se releen cada segundo.
      if (++cuadro % 60 === 0) leerColores();
      p.x += (p.objX - p.x) * 0.12;
      p.y += (p.objY - p.y) * 0.12;
      p.fuerza += (p.objFuerza - p.fuerza) * 0.06;

      for (const n of nodos) {
        if (p.fuerza > 0.01) {
          const dx = n.x - p.x;
          const dy = n.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < RADIO_REPULSION && d > 0.1) {
            const empuje = (1 - d / RADIO_REPULSION) * 0.12 * p.fuerza;
            n.vx += (dx / d) * empuje;
            n.vy += (dy / d) * empuje;
          }
        }
        for (const pulso of pulsos) {
          const dx = n.x - pulso.x;
          const dy = n.y - pulso.y;
          const d = Math.hypot(dx, dy);
          if (Math.abs(d - pulso.t * 7) < 14 && d > 0.1) {
            n.vx += (dx / d) * 0.9;
            n.vy += (dy / d) * 0.9;
          }
        }
        // Vuelve de a poco a su deriva propia, como con fricción.
        n.vx += (n.bx - n.vx) * 0.03;
        n.vy += (n.by - n.vy) * 0.03;
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0) { n.x = 0; n.vx = Math.abs(n.vx); n.bx = Math.abs(n.bx); }
        if (n.x > ancho) { n.x = ancho; n.vx = -Math.abs(n.vx); n.bx = -Math.abs(n.bx); }
        if (n.y < 0) { n.y = 0; n.vy = Math.abs(n.vy); n.by = Math.abs(n.by); }
        if (n.y > alto) { n.y = alto; n.vy = -Math.abs(n.vy); n.by = -Math.abs(n.by); }
      }
      for (const pulso of pulsos) pulso.t++;
      pulsos = pulsos.filter((pulso) => pulso.t < 60);
    }

    function dibujar() {
      ctx.clearRect(0, 0, ancho, alto);
      ctx.lineWidth = 1;
      for (let i = 0; i < nodos.length; i++) {
        const a = nodos[i];
        for (let j = i + 1; j < nodos.length; j++) {
          const b = nodos[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < ENLACE) {
            ctx.strokeStyle = `rgba(${colorBase},${(1 - d / ENLACE) * 0.18})`;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      }
      for (const n of nodos) {
        const d = Math.hypot(n.x - p.x, n.y - p.y);
        const cerca = p.fuerza > 0.01 && d < RADIO_CONEXION ? (1 - d / RADIO_CONEXION) * p.fuerza : 0;
        if (cerca > 0) {
          ctx.strokeStyle = `rgba(${colorDestacado},${cerca * 0.55})`;
          ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        }
        ctx.fillStyle = cerca > 0 ? `rgba(${colorDestacado},${0.5 + cerca * 0.5})` : `rgba(${colorBase},0.45)`;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r + cerca * 1.2, 0, Math.PI * 2); ctx.fill();
      }
      for (const pulso of pulsos) {
        ctx.strokeStyle = `rgba(${colorDestacado},${(1 - pulso.t / 60) * 0.35})`;
        ctx.beginPath(); ctx.arc(pulso.x, pulso.y, pulso.t * 7, 0, Math.PI * 2); ctx.stroke();
      }
    }

    function iniciar() {
      cancelAnimationFrame(raf);
      const paso = () => {
        actualizar();
        dibujar();
        raf = requestAnimationFrame(paso);
      };
      raf = requestAnimationFrame(paso);
    }

    function alMover(e) {
      const caja = panel.getBoundingClientRect();
      p.objX = e.clientX - caja.left;
      p.objY = e.clientY - caja.top;
      // Si el puntero recién entra, arranca desde donde está y no cruza el panel desde la esquina.
      if (p.objFuerza === 0) { p.x = p.objX; p.y = p.objY; }
      p.objFuerza = 1;
    }
    function alSalir() {
      p.objFuerza = 0;
    }
    function alTocar(e) {
      if (reducido) return;
      const caja = panel.getBoundingClientRect();
      pulsos.push({ x: e.clientX - caja.left, y: e.clientY - caja.top, t: 0 });
    }
    function alCambiarVisibilidad() {
      if (reducido) return;
      if (document.hidden) cancelAnimationFrame(raf);
      else iniciar();
    }

    const observador = new ResizeObserver(medir);
    observador.observe(panel);
    panel.addEventListener('pointermove', alMover);
    panel.addEventListener('pointerleave', alSalir);
    panel.addEventListener('pointerdown', alTocar);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    medir();
    if (reducido) dibujar();
    else iniciar();

    // Limpieza: al salir de la pantalla se frena el bucle y se sacan los listeners. Sin esto, la
    // animación seguiría corriendo (y gastando batería) aunque el login ya no se vea.
    return () => {
      cancelAnimationFrame(raf);
      observador.disconnect();
      panel.removeEventListener('pointermove', alMover);
      panel.removeEventListener('pointerleave', alSalir);
      panel.removeEventListener('pointerdown', alTocar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, []);

  return (
    <div className="k-red" aria-hidden="true">
      <canvas ref={lienzoRef} />
    </div>
  );
}
