// Marco de las pantallas de acceso (login y registro): el fondo de ondas ocupa toda la pantalla; a
// la izquierda va la marca con la frase, y a la derecha el formulario en un panel de vidrio.
// Es un componente reutilizable: cada pantalla le pasa su frase por props y el formulario como
// "children" (lo que va entre <PanelAcceso> y </PanelAcceso>).
import { useSelector } from 'react-redux';
import OndasFondo from './OndasFondo';
import LogoKora from './LogoKora';

export default function PanelAcceso({ titular, bajada, children }) {
  const nombreSitio = useSelector((s) => s.sitio.configuracion?.nombreSitio) || 'Kora';

  return (
    <div className="k-auth">
      <OndasFondo />
      <div className="k-auth-panel">
        <div className="k-auth-marca">
          <LogoKora tamano={34} azulejo />
          <span>{nombreSitio}</span>
        </div>
        <div className="k-auth-cuerpo">
          <p className="k-auth-claim k-revela">{titular}</p>
          <p className="k-auth-sub k-revela k-revela-2">{bajada}</p>
        </div>
        <span className="k-auth-foot k-revela k-revela-3">Sistema de gestión de clientes</span>
      </div>

      <main className="k-auth-form">
        <div className="d-flex flex-column gap-3">{children}</div>
      </main>
    </div>
  );
}
