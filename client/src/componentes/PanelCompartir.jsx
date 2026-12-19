// Panel para compartir un contenido con otros usuarios: busca por nombre o email, se eligen con
// casillas y se envía. Es lo que pide la consigna: "compartirlo con usuarios que busquen".
//   contenido    → el contenido a compartir (trae sus destinatarios actuales)
//   alCompartir        → avisa al padre con los usuarios nuevos, para actualizar la lista
//   alDejarDeCompartir → avisa al padre que se le sacó el acceso a un usuario
//   alCerrar           → cierra el panel
import { useEffect, useState } from 'react';
import { api, mensajeDeError } from '../api/cliente';

export default function PanelCompartir({ contenido, alCompartir, alDejarDeCompartir, alCerrar }) {
  const [termino, setTermino] = useState('');
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  // Map id → usuario: se guardan los objetos completos para mostrar los nombres elegidos aunque
  // después cambie la búsqueda.
  const [elegidos, setElegidos] = useState(() => new Map());
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [quitandoId, setQuitandoId] = useState(null); // a quién se le está sacando el acceso

  const yaLoTienen = new Set((contenido.destinatarios ?? []).map((u) => u.id));
  const corto = termino.trim().length < 2;

  // Búsqueda mientras se escribe: espera 250 ms sin teclas (debounce) y cancela el pedido anterior.
  // Es el mismo patrón que la búsqueda global de la barra de arriba.
  useEffect(() => {
    if (corto) {
      setResultados([]);
      return undefined;
    }
    const control = new AbortController();
    const espera = setTimeout(async () => {
      setBuscando(true);
      try {
        // params: axios arma "?q=..." y codifica el texto (espacios, tildes, &...).
        const { data } = await api.get('/usuarios/buscar', { params: { q: termino.trim() }, signal: control.signal });
        setResultados(data);
      } catch (err) {
        if (err.code !== 'ERR_CANCELED') setResultados([]);
      }
      setBuscando(false);
    }, 250);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [termino, corto]);

  function alternar(usuario) {
    // Inmutable: se arma un Map nuevo. Con elegidos.set() sobre el mismo Map, React no se entera.
    setElegidos((anterior) => {
      const nuevo = new Map(anterior);
      if (nuevo.has(usuario.id)) nuevo.delete(usuario.id);
      else nuevo.set(usuario.id, usuario);
      return nuevo;
    });
  }

  // Dejar de compartir con una persona. No pide confirmación: se puede deshacer volviendo a
  // compartir. Mientras tanto, la ✕ de esa persona queda deshabilitada (evita el doble clic).
  async function quitar(usuario) {
    setError('');
    setQuitandoId(usuario.id);
    try {
      await api.delete(`/contenidos/${contenido.id}/compartir/${usuario.id}`);
      alDejarDeCompartir(usuario);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo dejar de compartir.'));
    }
    setQuitandoId(null);
  }

  async function enviar() {
    setEnviando(true);
    setError('');
    try {
      await api.post(`/contenidos/${contenido.id}/compartir`, { usuarioIds: [...elegidos.keys()] });
      alCompartir([...elegidos.values()]);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo compartir.'));
      setEnviando(false);
    }
  }

  return (
    <div className="mt-3 pt-3 border-top" style={{ maxWidth: 480 }}>
      <label className="form-label small fw-medium" htmlFor={`compartir-${contenido.id}`}>Compartir con…</label>
      <input id={`compartir-${contenido.id}`} type="search" className="form-control form-control-sm mb-2"
        placeholder="Buscá por nombre o email (mínimo 2 letras)" value={termino}
        onChange={(e) => setTermino(e.target.value)} autoComplete="off" autoFocus />

      {yaLoTienen.size > 0 && (
        <div className="d-flex flex-wrap align-items-center gap-1 mb-2">
          <span className="text-secondary small me-1">Ya lo tienen:</span>
          {contenido.destinatarios.map((u) => (
            <span className="k-tag k-tag-neutral d-inline-flex align-items-center gap-1" key={u.id}>
              {u.nombre}
              <button type="button" className="btn-close k-tag-quitar" disabled={quitandoId === u.id}
                onClick={() => quitar(u)} aria-label={`Dejar de compartir con ${u.nombre}`}
                title={`Dejar de compartir con ${u.nombre}`} />
            </span>
          ))}
        </div>
      )}

      {!corto && !buscando && resultados.length === 0 && (
        <p className="text-secondary small mb-2">No se encontraron usuarios.</p>
      )}

      {resultados.map((u) => {
        const yaLoTiene = yaLoTienen.has(u.id);
        const id = `usuario-${contenido.id}-${u.id}`;
        return (
          <div className="form-check" key={u.id}>
            {/* checked sale del estado: casilla controlada, como un input de texto. */}
            <input className="form-check-input" type="checkbox" id={id} disabled={yaLoTiene}
              checked={yaLoTiene || elegidos.has(u.id)} onChange={() => alternar(u)} />
            <label className="form-check-label small" htmlFor={id}>
              {u.nombre} <span className="text-secondary">({u.email}){yaLoTiene && ' · ya lo tiene'}</span>
            </label>
          </div>
        );
      })}

      {elegidos.size > 0 && (
        <p className="small mt-2 mb-0">
          Vas a compartir con: <b>{[...elegidos.values()].map((u) => u.nombre).join(', ')}</b>
        </p>
      )}

      {error && <div className="alert alert-danger py-2 mt-2 mb-0">{error}</div>}

      <div className="d-flex gap-2 mt-2">
        <button type="button" className="btn btn-sm btn-dark" disabled={elegidos.size === 0 || enviando} onClick={enviar}>
          {enviando && <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />}
          Compartir{elegidos.size > 0 && ` (${elegidos.size})`}
        </button>
        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={alCerrar}>Cancelar</button>
      </div>
    </div>
  );
}
