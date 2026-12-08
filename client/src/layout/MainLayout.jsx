// Marco de todas las pantallas con sesión: menú lateral, barra superior y la página del momento.
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Outlet } from 'react-router-dom';
import Sidebar from '../componentes/Sidebar';
import Navbar from '../componentes/Navbar';
import { cargarMiTema } from '../store/sitioSlice';
import { usePantallaAngosta } from '../hooks/usePantallaAngosta';

export default function MainLayout() {
  const dispatch = useDispatch();

  // El estado "menú contraído" vive acá, en el padre, porque lo necesitan dos lugares: el Sidebar
  // (para achicarse) y el contenido (para correrse). Esto en React se llama "levantar el estado":
  // el padre lo guarda y se lo pasa a los hijos por props.
  const [menuContraido, setMenuContraido] = useState(false);

  // En el celular el menú va siempre contraído (no hay lugar para abrirlo) y no se ofrece el botón
  // para expandirlo: un botón que no hace nada confunde. Es un dato derivado: no se guarda.
  const angosta = usePantallaAngosta();
  const contraido = angosta || menuContraido;

  // Al entrar con sesión se pide el tema personal (necesita token, por eso no se pide al arrancar).
  useEffect(() => {
    dispatch(cargarMiTema());
  }, [dispatch]);

  return (
    <div className="k-shell">
      {/* El hijo no cambia el estado directamente: llama a la función que recibió por props. */}
      <Sidebar contraido={contraido} alAlternar={angosta ? null : () => setMenuContraido((c) => !c)} />
      <div className={`k-main ${contraido ? 'collapsed' : ''}`}>
        <Navbar />
        <main className="k-page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
