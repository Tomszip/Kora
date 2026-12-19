// Logo de Kora: una "K" hecha con cuatro nodos unidos, la idea de una red de personas y de lo que
// comparten. Es un SVG dibujado a mano (no una imagen), así se ve nítido en cualquier tamaño y
// toma el color del texto que lo rodea (currentColor).
//
// Props:
//   tamano → ancho y alto en píxeles
//   azulejo → si es true, va dentro del cuadrado redondeado verde azulado (el ícono de la app)
export default function LogoKora({ tamano = 30, azulejo = false, className = '' }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      {azulejo && <rect width="64" height="64" rx="15" fill="#0B7480" />}
      <g fill={azulejo ? '#fff' : 'currentColor'} stroke={azulejo ? '#fff' : 'currentColor'}>
        <MarcaK />
      </g>
    </svg>
  );
}

// El trazo de la K, sin colores: lo usa el logo y también el favicon (public/favicon.svg).
function MarcaK() {
  return (
    <>
      <path d="M20 17 V47 M20 32 L44 16 M20 32 L44 48" strokeWidth="5" strokeLinecap="round" fill="none" />
      <circle cx="20" cy="15" r="6" stroke="none" />
      <circle cx="20" cy="49" r="6" stroke="none" />
      <circle cx="46" cy="15" r="6" stroke="none" />
      <circle cx="46" cy="49" r="6" stroke="none" />
    </>
  );
}
