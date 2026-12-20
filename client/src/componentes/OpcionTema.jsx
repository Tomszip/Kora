// Una opción de tema: toda la tarjeta es un <label>, así que tocar en cualquier parte marca el
// radio (y se puede usar con teclado, porque el radio es un input real). La usan Mi perfil (tema
// propio) y Configuración (tema del sitio).

// Los colores de muestra van a mano a propósito: enseñan cómo se ve OTRO tema, así que no pueden
// salir de las variables CSS del tema activo. Mitad fondo, mitad acento.
const MUESTRAS = {
  Claro: ['#F3F8F8', '#006A75'],
  Oscuro: ['#0D1416', '#56C4CA'],
  'Alto contraste': ['#FFFFFF', '#020B10'],
};

function fondoDeMuestra(nombre) {
  const [fondo, acento] = MUESTRAS[nombre] || MUESTRAS.Claro;
  return `linear-gradient(135deg, ${fondo} 50%, ${acento} 50%)`;
}

export default function OpcionTema({ nombreGrupo, elegida, alElegir, titulo, detalle, icono }) {
  return (
    <label className={`card p-3 tema-opcion ${elegida ? 'seleccionado' : ''}`}>
      <div className="d-flex align-items-center gap-3">
        {icono || <span className="tema-swatch" style={{ background: fondoDeMuestra(titulo) }} aria-hidden="true" />}
        <div className="flex-grow-1">
          <p className="fw-medium text-dark mb-0">{titulo}</p>
          {detalle && <p className="text-secondary mb-0" style={{ fontSize: 11.5 }}>{detalle}</p>}
        </div>
        <input type="radio" className="form-check-input" name={nombreGrupo} checked={elegida} onChange={alElegir} />
      </div>
    </label>
  );
}
