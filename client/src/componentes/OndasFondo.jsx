// Fondo de ondas: cintas hechas con muchas líneas finas que se mueven despacio. Cubre toda la
// pantalla y lo demás queda encima, en paneles de vidrio esmerilado.
//
// Los colores salen de las variables del tema activo (--ondaLinea y --ondaAcento), así cambian al
// cambiar de tema. La intensidad depende de dónde se usa (prop "variante"):
//   - 'acceso' (login y registro): --ondaAlfaAcceso, más marcada; es la pantalla de presentación.
//   - 'app' (dentro del sitio, en MainLayout): --ondaAlfa, más suave para no distraer.
//
// Cómo se dibuja una cinta: son ~44 líneas sinusoidales. Cada línea tiene una fase y una amplitud
// apenas distintas de la anterior; por eso a veces se juntan (la cinta se angosta) y a veces se
// separan (se abre como una tela). Sumar dos senos de distinta frecuencia hace que la onda no se
// vea mecánica. El tiempo corre la fase y la cinta "respira".
//
// Igual que la red anterior: useRef para llegar al <canvas> y un único useEffect que arranca la
// animación al montar y la limpia al desmontar. El estado de la animación NO va en useState,
// porque cambia 30 veces por segundo y no debe redibujar el componente.
import { useEffect, useRef } from 'react';

// Cada cinta: altura del centro (fracción del alto), amplitud (fracción del alto), frecuencias,
// velocidad, cuánto se abre, si va en el color de línea o en el acento, y su opacidad.
const CINTAS = [
  { centro: 0.40, amplitud: 0.20, f1: 1.6, f2: 3.1, velocidad: 0.16, apertura: 2.6, acento: false, alfa: 0.55 },
  { centro: 0.56, amplitud: 0.17, f1: 2.1, f2: 1.2, velocidad: -0.12, apertura: 2.1, acento: false, alfa: 0.48 },
  { centro: 0.50, amplitud: 0.13, f1: 1.2, f2: 2.6, velocidad: 0.09, apertura: 3.2, acento: true, alfa: 0.30 },
];
// Por si la hoja del tema todavía no cargó: líneas casi negras y el acento claro.
const COLORES_POR_DEFECTO = { linea: '6,12,14', acento: '120,214,220', alfa: 1 };
const LINEAS_POR_CINTA = 44;
const PASO_X = 10; // cada cuántos píxeles se calcula un punto de la curva
const MS_POR_CUADRO = 1000 / 30; // 30 cuadros por segundo alcanzan para un movimiento tan lento

// Lee los colores del tema activo. Si una variable falta o no es válida, usa los de por defecto.
function coloresDelTema(variableAlfa) {
  const css = getComputedStyle(document.documentElement);
  const rgb = (nombre, porDefecto) => {
    const valor = css.getPropertyValue(nombre).trim();
    return /^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(valor) ? valor : porDefecto;
  };
  const alfa = parseFloat(css.getPropertyValue(variableAlfa));
  return {
    linea: rgb('--ondaLinea', COLORES_POR_DEFECTO.linea),
    acento: rgb('--ondaAcento', COLORES_POR_DEFECTO.acento),
    alfa: Number.isFinite(alfa) ? alfa : 1,
  };
}

export default function OndasFondo({ variante = 'acceso' }) {
  const lienzoRef = useRef(null);

  useEffect(() => {
    const lienzo = lienzoRef.current;
    const ctx = lienzo.getContext('2d');
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ancho = 0;
    let alto = 0;
    let raf = 0;
    let anterior = 0;
    let tiempo = 0;
    const variableAlfa = variante === 'app' ? '--ondaAlfa' : '--ondaAlfaAcceso';
    let colores = coloresDelTema(variableAlfa);

    function medir() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ancho = lienzo.clientWidth;
      alto = lienzo.clientHeight;
      lienzo.width = Math.round(ancho * dpr);
      lienzo.height = Math.round(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dibujar();
    }

    function dibujar() {
      ctx.clearRect(0, 0, ancho, alto);
      if (colores.alfa <= 0) return; // alto contraste: fondo liso
      ctx.lineWidth = 0.8;
      for (const c of CINTAS) {
        const color = c.acento ? colores.acento : colores.linea;
        for (let i = 0; i < LINEAS_POR_CINTA; i++) {
          const t = i / (LINEAS_POR_CINTA - 1); // 0 → 1 a lo ancho de la cinta
          // Las líneas del medio, más opacas; las de los bordes se desvanecen.
          const alfa = Math.min(1, c.alfa * colores.alfa * (0.35 + 0.65 * Math.sin(t * Math.PI)));
          ctx.strokeStyle = `rgba(${color},${alfa.toFixed(3)})`;
          ctx.beginPath();
          for (let x = -PASO_X; x <= ancho + PASO_X; x += PASO_X) {
            const u = x / ancho; // posición horizontal de 0 a 1
            const fase = tiempo * c.velocidad;
            // Cuánto se separan las líneas: varía a lo largo de la pantalla, por eso la cinta se
            // abre y se cierra.
            const abre = Math.sin(u * Math.PI * 1.3 + fase * 0.7) * c.apertura;
            // Cada línea con su propia amplitud (de 0.5 a 1.4 veces): la cinta se abre en abanico.
            const amplitud = alto * c.amplitud * (0.5 + 0.9 * t);
            const y = alto * c.centro
              + Math.sin(u * Math.PI * c.f1 + fase + t * abre) * amplitud
              + Math.sin(u * Math.PI * c.f2 - fase * 0.8 + t * 1.1) * amplitud * 0.45;
            if (x === -PASO_X) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      }
    }

    function paso(ahora) {
      raf = requestAnimationFrame(paso);
      if (ahora - anterior < MS_POR_CUADRO) return;
      tiempo += (ahora - anterior || MS_POR_CUADRO) / 1000;
      anterior = ahora;
      dibujar();
    }

    function iniciar() {
      cancelAnimationFrame(raf);
      anterior = performance.now();
      raf = requestAnimationFrame(paso);
    }

    // useTemaActivo avisa con "kora:tema" cuando la hoja nueva ya está aplicada: recién ahí se
    // leen los colores nuevos (y se redibuja, por si la animación está quieta).
    function alCambiarTema() {
      colores = coloresDelTema(variableAlfa);
      dibujar();
    }
    window.addEventListener('kora:tema', alCambiarTema);

    // Con la pestaña oculta no tiene sentido gastar batería dibujando.
    function alCambiarVisibilidad() {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!reducido) iniciar();
    }

    const observador = new ResizeObserver(medir);
    observador.observe(lienzo);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    // Con "reducir movimiento" activado en el sistema se dibuja un solo cuadro quieto.
    if (!reducido) iniciar();

    return () => {
      cancelAnimationFrame(raf);
      observador.disconnect();
      window.removeEventListener('kora:tema', alCambiarTema);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [variante]);

  return <canvas ref={lienzoRef} className="k-ondas" aria-hidden="true" />;
}
