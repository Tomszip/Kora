// Configuración del sitio (solo admin): el nombre del sitio y el tema por defecto, que es el que
// ven todos los que no eligieron uno propio y el que tienen las pantallas de acceso.
// Lo personal de cada usuario (datos, contraseña y tema propio) está en Mi perfil.
//
// No hace falta recargar nada después de guardar: se actualiza el store de Redux (sitioSlice) y el
// hook useTemaActivo, que está escuchando ese dato, cambia la hoja de estilos y el título solo.
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api, mensajeDeError } from '../api/cliente';
import { configuracionActualizada } from '../store/sitioSlice';
import OpcionTema from '../componentes/OpcionTema';

export default function Configuracion() {
  const dispatch = useDispatch();
  const configuracion = useSelector((s) => s.sitio.configuracion);

  const [temas, setTemas] = useState(null);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  // Arrancan con lo que ya está en el store.
  const [nombreSitio, setNombreSitio] = useState(configuracion?.nombreSitio ?? '');
  const [temaSitioId, setTemaSitioId] = useState(configuracion?.temaActivo?.id ?? null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const control = new AbortController();
    api.get('/temas', { signal: control.signal })
      .then(({ data }) => setTemas(data))
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setTemas([]);
        setError(mensajeDeError(err, 'No se pudieron cargar los temas.'));
      });
    return () => control.abort();
  }, []);

  async function guardar(e) {
    e.preventDefault();
    setError('');
    setExito('');
    if (!nombreSitio.trim()) return setError('El nombre del sitio es obligatorio.');
    if (!temaSitioId) return setError('Elegí un tema por defecto.');

    setGuardando(true);
    try {
      const { data } = await api.put('/configuracion', { nombreSitio: nombreSitio.trim(), temaActivoId: temaSitioId });
      // Al actualizar el store cambian solos el título de la pestaña, el nombre en el menú y, si
      // el admin no tiene tema propio, los colores.
      dispatch(configuracionActualizada(data));
      setNombreSitio(data.nombreSitio);
      setExito('Configuración del sitio guardada.');
    } catch (err) {
      setError(mensajeDeError(err, 'Error al guardar la configuración.'));
    }
    setGuardando(false);
  }

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 mb-1">Configuración</h1>
        <p className="text-secondary mb-0">Ajustes generales del sitio, para todos los usuarios.</p>
      </div>

      {error && <div className="alert alert-danger py-2 small" role="alert">{error}</div>}
      {exito && <div className="alert alert-success py-2 small" role="status">{exito}</div>}

      <form onSubmit={guardar} noValidate>
        <div className="row g-4 mb-4">
          <div className="col-12 col-lg-6">
            <section className="card p-4 h-100" aria-labelledby="titulo-nombre">
              <h2 className="h6 mb-1" id="titulo-nombre"><i className="bi bi-type me-2" aria-hidden="true" />Nombre del sitio</h2>
              <p className="text-secondary small mb-3">Aparece en la pestaña del navegador, en el menú y en las pantallas de acceso.</p>
              <label className="form-label" htmlFor="conf-nombre">Nombre</label>
              <input id="conf-nombre" className="form-control" value={nombreSitio} maxLength={100}
                onChange={(e) => setNombreSitio(e.target.value)} placeholder="Nombre que se muestra como título" />
            </section>
          </div>

          <div className="col-12 col-lg-6">
            <section className="card p-4 h-100" aria-labelledby="titulo-tema-sitio">
              <h2 className="h6 mb-1" id="titulo-tema-sitio"><i className="bi bi-palette me-2" aria-hidden="true" />Tema por defecto</h2>
              <p className="text-secondary small mb-3">
                Lo ven el login, el registro y todos los usuarios que no eligieron un tema propio en su perfil.
              </p>
              {temas === null ? (
                <p className="text-secondary small" aria-busy="true">Cargando temas…</p>
              ) : (
                <div className="d-flex flex-column gap-2" role="radiogroup" aria-label="Tema por defecto">
                  {temas.map((t) => (
                    <OpcionTema key={t.id} nombreGrupo="tema-sitio" elegida={temaSitioId === t.id}
                      alElegir={() => setTemaSitioId(t.id)} titulo={t.nombre} />
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        <button type="submit" className="btn btn-dark" disabled={guardando || temas === null}>
          {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          Guardar configuración del sitio
        </button>
      </form>
    </>
  );
}
