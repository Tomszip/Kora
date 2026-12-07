// Se muestra cuando la API no responde o el sitio todavía no se instaló. En PW1 el frontend
// redirigía al instalador web; ahora el instalador es un comando, así que se explica cómo correrlo.
import { useDispatch, useSelector } from 'react-redux';
import { cargarConfiguracion } from '../store/sitioSlice';

export default function SitioNoDisponible() {
  const dispatch = useDispatch();
  const { estado, error } = useSelector((s) => s.sitio);
  const sinApi = estado === 'error';

  return (
    <div className="k-cargando-pantalla px-3">
      <div className="card p-4" style={{ maxWidth: 520 }}>
        <h1 style={{ fontSize: 20, fontWeight: 600 }} className="mb-2">
          {sinApi ? 'No se puede conectar con el servidor' : 'El sitio todavía no está instalado'}
        </h1>
        {sinApi ? (
          <>
            <p className="text-secondary mb-2" style={{ fontSize: 14 }}>{error}</p>
            <p className="mb-3" style={{ fontSize: 14 }}>
              Revisá que MySQL esté encendido en el panel de XAMPP y que la API esté corriendo
              (<code>npm run dev</code> dentro de la carpeta <code>server</code>).
            </p>
          </>
        ) : (
          <p className="mb-3" style={{ fontSize: 14 }}>
            Corré <code>npm run instalar</code> dentro de la carpeta <code>server</code>: te pide los datos
            de la base, el nombre del sitio y el administrador.
          </p>
        )}
        <button className="btn btn-dark" onClick={() => dispatch(cargarConfiguracion())}>Reintentar</button>
      </div>
    </div>
  );
}
