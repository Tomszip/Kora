// Categorías (solo admin): las etiquetas con las que se clasifican los contenidos. La ruta ya está
// detrás de <RutaProtegida soloAdmin>, y además el backend exige el rol en cada pedido.
import { useState } from 'react';
import { api, mensajeDeError } from '../api/cliente';
import { useDatos } from '../hooks/useDatos';

export default function Categorias() {
  // useDatos (hook propio) hace el GET al montar la pantalla y devuelve la lista, si está cargando
  // y el error. setDatos deja actualizar la lista a mano después de crear, editar o borrar, sin
  // volver a pedirla entera al servidor.
  const { datos: categorias, setDatos: setCategorias, cargando, error, setError } = useDatos('/categorias', []);
  // null = cerrado · 'nueva' = alta · objeto = la categoría que se edita
  const [formulario, setFormulario] = useState(null);
  const [guardando, setGuardando] = useState(false);

  // Crear y editar comparten el formulario: el valor de "formulario" dice cuál de los dos es.
  async function guardar(valores) {
    setGuardando(true); // deshabilita el botón para que un doble clic no cree dos categorías
    setError('');
    try {
      if (formulario === 'nueva') {
        const { data } = await api.post('/categorias', valores);
        // Estado inmutable: se arma un arreglo nuevo (nunca push sobre el actual), así React
        // detecta el cambio y vuelve a dibujar. Se ordena igual que lo devuelve la API.
        setCategorias((lista) => [...lista, data].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
      } else {
        const { data } = await api.put(`/categorias/${formulario.id}`, valores);
        // map devuelve un arreglo nuevo con la categoría editada en su lugar.
        setCategorias((lista) => lista.map((c) => (c.id === data.id ? data : c)));
      }
      setFormulario(null);
    } catch (err) {
      // 409 si el nombre ya existe (sin importar mayúsculas ni tildes: lo decide la collation).
      setError(mensajeDeError(err, 'No se pudo guardar la categoría.'));
    }
    setGuardando(false);
  }

  // Antes de borrar se avisa cuántos contenidos la usan. En la base, la clave foránea tiene
  // ON DELETE SET NULL: esos contenidos quedan "sin categoría", no se borran.
  async function eliminar(categoria) {
    const uso = categoria.cantidadContenidos > 0
      ? ` ${categoria.cantidadContenidos} contenido(s) la usan y van a quedar sin categoría (no se borran).`
      : '';
    if (!window.confirm(`¿Eliminar la categoría «${categoria.nombre}»?${uso}`)) return;
    setError('');
    try {
      await api.delete(`/categorias/${categoria.id}`);
      setCategorias((lista) => lista.filter((c) => c.id !== categoria.id));
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo eliminar la categoría.'));
    }
  }

  return (
    <>
      <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap mb-4">
        <div>
          <h1 className="h3 mb-1">Categorías</h1>
          <p className="text-secondary mb-0">Las etiquetas que los usuarios eligen al subir un contenido.</p>
        </div>
        <button className="btn btn-dark btn-sm" onClick={() => setFormulario('nueva')}>
          <i className="bi bi-plus-lg me-1" />Nueva categoría
        </button>
      </div>

      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      {/* key distinta por categoría: al pasar de editar una a editar otra, React descarta el
          formulario anterior y monta uno nuevo con los valores correctos. */}
      {formulario && (
        <FormularioCategoria key={formulario === 'nueva' ? 'nueva' : formulario.id}
          categoria={formulario === 'nueva' ? null : formulario} guardando={guardando}
          alGuardar={guardar} alCancelar={() => setFormulario(null)} />
      )}

      {/* Tres estados posibles: cargando (esqueleto gris), lista vacía (mensaje con sugerencia)
          o la tabla. En el celular, la clase k-tabla-movil la dibuja como tarjetas. */}
      {cargando ? (
        <div className="card k-skeleton" aria-busy="true" aria-label="Cargando categorías">
          {[1, 2, 3].map((i) => (
            <div className="k-skel-row" key={i}><span className="k-skel k-skel-line" /><span className="k-skel k-skel-line corta" /></div>
          ))}
        </div>
      ) : categorias.length === 0 ? (
        <div className="card k-empty">
          <i className="bi bi-tags k-empty-icon" aria-hidden="true" />
          <p className="k-empty-title">Todavía no hay categorías</p>
          <p className="k-empty-text">Creá algunas (por ejemplo: Precios, Marketing, Documentos) para que los usuarios ordenen lo que suben.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="table-responsive">
            <table className="table k-tabla k-tabla-movil align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th className="ps-4 py-3" scope="col">Nombre</th>
                  <th className="py-3" scope="col">Descripción</th>
                  <th className="py-3 text-end" scope="col" style={{ width: 120 }}>Contenidos</th>
                  <th className="pe-3 py-3 text-end" scope="col" style={{ width: 96 }}><span className="visually-hidden">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {categorias.map((c) => (
                  <tr key={c.id}>
                    <td className="ps-4 py-3 fw-medium text-dark">{c.nombre}</td>
                    <td className="py-3 text-secondary small k-celda-ancha">{c.descripcion || '—'}</td>
                    <td className="py-3 text-end k-num" data-label="Contenidos">{c.cantidadContenidos}</td>
                    <td className="pe-3 py-3 text-end text-nowrap">
                      <button className="btn btn-sm btn-light px-2" onClick={() => setFormulario(c)}
                        title={`Editar ${c.nombre}`} aria-label={`Editar ${c.nombre}`}>
                        <i className="bi bi-pencil" />
                      </button>
                      <button className="btn btn-sm btn-light px-2" onClick={() => eliminar(c)}
                        title={`Eliminar ${c.nombre}`} aria-label={`Eliminar ${c.nombre}`}>
                        <i className="bi bi-trash text-danger" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

// Formulario de alta y edición. Recibe la categoría (null si es nueva) y avisa al padre con
// alGuardar: el componente no habla con la API, eso lo decide la página.
function FormularioCategoria({ categoria, guardando, alGuardar, alCancelar }) {
  // Inputs controlados: el valor vive en el estado y cada tecla lo actualiza con onChange.
  const [nombre, setNombre] = useState(categoria?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(categoria?.descripcion ?? '');
  const [error, setError] = useState('');

  function enviar(e) {
    e.preventDefault(); // sin esto el navegador recargaría la página al enviar el form
    // Validación rápida para el usuario; la que vale es la del backend (leerDatos en categorias.controller).
    if (!nombre.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    setError('');
    alGuardar({ nombre: nombre.trim(), descripcion: descripcion.trim() });
  }

  return (
    <section className="card p-4 mb-4" aria-labelledby="titulo-form-categoria">
      <h2 className="h6 mb-3" id="titulo-form-categoria">{categoria ? 'Editar categoría' : 'Nueva categoría'}</h2>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {/* noValidate: los mensajes de error los muestra la app, no los globos del navegador. */}
      <form onSubmit={enviar} noValidate>
        <div className="mb-3">
          <label className="form-label" htmlFor="cat-nombre">Nombre</label>
          <input id="cat-nombre" className="form-control" value={nombre} onChange={(e) => setNombre(e.target.value)}
            maxLength={80} placeholder="Por ejemplo: Precios" autoComplete="off" autoFocus />
        </div>
        <div className="mb-3">
          <label className="form-label" htmlFor="cat-descripcion">Descripción <span className="text-secondary fw-normal">(opcional)</span></label>
          <textarea id="cat-descripcion" className="form-control" rows={2} value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)} maxLength={255} placeholder="Para qué se usa" />
        </div>
        <div className="d-flex gap-2">
          <button type="submit" className="btn btn-dark" disabled={guardando}>
            {guardando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {categoria ? 'Guardar cambios' : 'Crear categoría'}
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={alCancelar}>Cancelar</button>
        </div>
      </form>
    </section>
  );
}
