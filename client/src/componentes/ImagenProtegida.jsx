// Muestra una imagen que la API solo entrega con token (ver api/archivos.js). Mientras carga, o si
// falla, deja el ícono de imagen en su lugar.
import { useEffect, useState } from 'react';
import { pedirArchivo } from '../api/archivos';

export default function ImagenProtegida({ contenido, className, style }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    const control = new AbortController();
    let urlCreada = null;

    pedirArchivo(contenido, { signal: control.signal })
      .then((blob) => {
        // createObjectURL da una dirección local (blob:...) que un <img> sí puede usar.
        urlCreada = URL.createObjectURL(blob);
        setUrl(urlCreada);
      })
      .catch(() => {
        // Cancelado o sin permiso: queda el ícono.
      });

    // Limpieza: cancela el pedido si todavía no terminó y libera la memoria del blob. Sin esto,
    // cada imagen quedaría ocupando memoria aunque el componente ya no esté en pantalla.
    return () => {
      control.abort();
      if (urlCreada) URL.revokeObjectURL(urlCreada);
    };
    // Depende solo de la URL: si el padre vuelve a dibujar con el mismo contenido, no se pide de nuevo.
  }, [contenido.archivoUrl]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!url) {
    return (
      <div className={`k-tile ${className ?? ''}`} style={style} aria-hidden="true">
        <i className="bi bi-file-image fs-5" />
      </div>
    );
  }
  return <img src={url} alt={contenido.titulo} className={className} style={{ objectFit: 'cover', ...style }} />;
}
