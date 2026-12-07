// Indicador de carga. Es un componente mínimo para ver cómo funcionan las props: quien lo usa
// decide el texto y si ocupa toda la pantalla, y el componente solo dibuja según eso.
export default function Cargando({ texto = 'Cargando…', pantallaCompleta = false }) {
  return (
    <div
      className={`d-flex align-items-center justify-content-center gap-2 text-secondary ${pantallaCompleta ? 'k-cargando-pantalla' : 'py-5'}`}
      role="status"
    >
      <span className="spinner-border spinner-border-sm" aria-hidden="true" />
      <span style={{ fontSize: 14 }}>{texto}</span>
    </div>
  );
}
