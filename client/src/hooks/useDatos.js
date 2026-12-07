// Hook propio para el patrón que se repite en todas las pantallas: pedir datos a la API al montar,
// con su estado de carga y de error, y cancelar el pedido si el componente se desmonta.
//
//   const { datos, setDatos, cargando, error, setError } = useDatos('/categorias', []);
//
// Un hook propio es una función que empieza con "use" y usa otros hooks adentro. No comparte el
// estado entre componentes: cada pantalla que lo llama tiene su propia copia. Lo que se reutiliza
// es la lógica (en Angular, esto se repartía entre un servicio y el ngOnInit de cada componente).
import { useEffect, useState } from 'react';
import { api, mensajeDeError } from '../api/cliente';

export function useDatos(url, valorInicial) {
  const [datos, setDatos] = useState(valorInicial);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const control = new AbortController();
    setCargando(true);
    setError('');
    api.get(url, { signal: control.signal })
      .then(({ data }) => {
        setDatos(data);
        setCargando(false);
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(mensajeDeError(err, 'No se pudieron cargar los datos.'));
        setCargando(false);
      });
    return () => control.abort();
    // Si cambia la URL (por ejemplo, otro filtro en ?usuarioId=), se vuelve a pedir.
  }, [url]);

  // setDatos se devuelve para que la pantalla actualice la lista después de crear, editar o borrar
  // sin volver a pedirla entera.
  return { datos, setDatos, cargando, error, setError };
}
