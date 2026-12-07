// Lugar provisorio para las pantallas que todavía no se migraron de Angular. Se va reemplazando
// una por una en los próximos pasos.
export default function EnConstruccion({ titulo }) {
  return (
    <div className="d-flex flex-column gap-2">
      <h1 className="h3 mb-0">{titulo}</h1>
      <div className="card p-4 text-secondary" style={{ fontSize: 14 }}>
        <i className="bi bi-cone-striped me-2" />
        Esta pantalla se está pasando a React. El backend ya está listo.
      </div>
    </div>
  );
}
