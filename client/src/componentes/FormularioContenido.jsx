// Formulario para subir un contenido: texto, imagen o archivo. Arma un FormData (multipart) y se
// lo pasa al padre, que hace el pedido.
//   categorias → para el desplegable
//   alSubir    → función async del padre; devuelve true si salió bien (y el formulario se limpia)
import { useEffect, useRef, useState } from 'react';
import Selector from './controles/Selector';
import { formatearTamanio } from '../utils/formato';

// Las mismas reglas que valida el backend (utils/archivos.js). Acá son solo para avisar antes de
// mandar 10 MB que después se van a rechazar.
const EXTENSIONES = {
  imagen: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
  archivo: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'zip'],
};
const TAMANIO_MAXIMO = 10 * 1024 * 1024;

const VACIO = { titulo: '', tipo: 'texto', texto: '', categoriaId: '' };

export default function FormularioContenido({ categorias, alSubir }) {
  const [datos, setDatos] = useState(VACIO);
  const [archivo, setArchivo] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [error, setError] = useState('');
  const [subiendo, setSubiendo] = useState(false);

  // El <input type="file"> es "no controlado": su valor lo maneja el navegador y no se puede
  // asignar desde el estado. Con la ref se lo puede vaciar después de subir.
  const inputArchivo = useRef(null);

  // Vista previa de la imagen elegida. El archivo todavía está en la PC del usuario: se crea una
  // URL local para mostrarlo, y la limpieza la libera cuando cambia el archivo o se desmonta.
  useEffect(() => {
    if (!archivo || datos.tipo !== 'imagen') {
      setVistaPrevia(null);
      return undefined;
    }
    const url = URL.createObjectURL(archivo);
    setVistaPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo, datos.tipo]);

  function cambiar(e) {
    const { name, value } = e.target;
    setDatos((anterior) => ({ ...anterior, [name]: value }));
    // Al cambiar de tipo, el archivo elegido ya no sirve (una imagen no es un "archivo" y viceversa).
    if (name === 'tipo') vaciarArchivo();
  }

  function vaciarArchivo() {
    setArchivo(null);
    if (inputArchivo.current) inputArchivo.current.value = '';
  }

  function elegirArchivo(e) {
    setError('');
    const elegido = e.target.files?.[0] ?? null;
    if (!elegido) {
      setArchivo(null);
      return;
    }
    const extension = elegido.name.split('.').pop().toLowerCase();
    if (!EXTENSIONES[datos.tipo].includes(extension)) {
      setError(`Para "${datos.tipo}" se aceptan: ${EXTENSIONES[datos.tipo].join(', ')}.`);
      vaciarArchivo();
      return;
    }
    if (elegido.size > TAMANIO_MAXIMO) {
      setError('El archivo supera el máximo de 10 MB.');
      vaciarArchivo();
      return;
    }
    setArchivo(elegido);
  }

  async function enviar(e) {
    e.preventDefault();
    setError('');
    if (!datos.titulo.trim()) return setError('El título es obligatorio.');
    if (datos.tipo === 'texto' && !datos.texto.trim()) return setError('Escribí el contenido de texto.');
    if (datos.tipo !== 'texto' && !archivo) return setError('Elegí un archivo.');

    // FormData = formulario multipart: el único formato que puede llevar un archivo. axios se da
    // cuenta solo y pone el Content-Type con su "boundary" (el separador entre campos). En el
    // backend lo lee multer.
    const formulario = new FormData();
    formulario.append('titulo', datos.titulo.trim());
    formulario.append('tipo', datos.tipo);
    formulario.append('texto', datos.texto.trim());
    if (datos.categoriaId) formulario.append('categoriaId', datos.categoriaId);
    if (datos.tipo !== 'texto') formulario.append('archivo', archivo);

    setSubiendo(true);
    const salioBien = await alSubir(formulario);
    setSubiendo(false);
    if (salioBien) {
      setDatos(VACIO);
      vaciarArchivo();
    }
  }

  return (
    <section className="card p-4 mb-4" aria-labelledby="titulo-nuevo-contenido">
      <h2 className="h6 mb-3" id="titulo-nuevo-contenido">Nuevo contenido</h2>
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      <form onSubmit={enviar} noValidate>
        <div className="row g-3 mb-3">
          <div className="col-12 col-md-6">
            <label className="form-label" htmlFor="cont-titulo">Título</label>
            <input id="cont-titulo" name="titulo" className="form-control" value={datos.titulo} onChange={cambiar}
              maxLength={150} placeholder="Por ejemplo: Lista de precios diciembre" autoComplete="off" />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label" htmlFor="cont-tipo">Tipo</label>
            <Selector id="cont-tipo" name="tipo" value={datos.tipo} onChange={cambiar} opciones={[
              { valor: 'texto', texto: 'Texto' }, { valor: 'imagen', texto: 'Imagen' }, { valor: 'archivo', texto: 'Archivo' },
            ]} />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label" htmlFor="cont-categoria">Categoría</label>
            <Selector id="cont-categoria" name="categoriaId" value={datos.categoriaId} onChange={cambiar} opciones={[
              { valor: '', texto: 'Sin categoría' }, ...categorias.map((c) => ({ valor: c.id, texto: c.nombre })),
            ]} />
          </div>

          {/* Renderizado condicional: cada tipo muestra solo el campo que le corresponde. */}
          {datos.tipo === 'texto' ? (
            <div className="col-12">
              <label className="form-label" htmlFor="cont-texto">Contenido</label>
              <textarea id="cont-texto" name="texto" className="form-control" rows={3} value={datos.texto}
                onChange={cambiar} maxLength={5000} placeholder="Escribí tu publicación…" />
            </div>
          ) : (
            <div className="col-12">
              <label className="form-label" htmlFor="cont-archivo">
                {datos.tipo === 'imagen' ? 'Imagen' : 'Archivo'}{' '}
                <span className="text-secondary fw-normal">({EXTENSIONES[datos.tipo].join(', ')} · hasta 10 MB)</span>
              </label>
              {/* El input de archivo del navegador ("Elegir archivo · Ningún archivo seleccionado") no
                  se puede estilizar: queda invisible pero usable, y su <label> hace de botón. Tocar
                  el label abre el mismo diálogo del sistema, y con Tab se llega igual al input. */}
              <input id="cont-archivo" ref={inputArchivo} type="file" className="k-archivo-input" onChange={elegirArchivo}
                accept={EXTENSIONES[datos.tipo].map((e) => `.${e}`).join(',')} />
              <label htmlFor="cont-archivo" className="k-archivo">
                <span className="btn btn-outline-secondary btn-sm"><i className="bi bi-paperclip me-1" aria-hidden="true" />Elegir archivo</span>
                <span className={`text-truncate ${archivo ? '' : 'text-secondary'}`}>
                  {archivo ? `${archivo.name} · ${formatearTamanio(archivo.size)}` : 'Ningún archivo elegido'}
                </span>
              </label>
              {vistaPrevia && (
                <img src={vistaPrevia} alt="Vista previa" className="mt-2 rounded border"
                  style={{ maxHeight: 140, maxWidth: '100%', objectFit: 'contain' }} />
              )}
            </div>
          )}
        </div>

        <button type="submit" className="btn btn-dark" disabled={subiendo}>
          {subiendo
            ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
            : <i className="bi bi-upload me-1" />}
          {subiendo ? 'Subiendo…' : 'Subir contenido'}
        </button>
      </form>
    </section>
  );
}
