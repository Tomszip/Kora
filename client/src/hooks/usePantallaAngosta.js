// Hook propio: avisa si la pantalla es angosta (celular). Lo usa MainLayout para dibujar el menú
// siempre contraído en el celular, que es lo mismo que hace el CSS a partir de ese ancho.
//
// window.matchMedia evalúa una media query desde JavaScript, y su evento "change" avisa cuando
// el resultado cambia (por ejemplo, al girar el teléfono). El listener se saca en la limpieza
// del efecto, para no dejarlo colgado cuando el componente desaparece.
import { useEffect, useState } from 'react';

const CONSULTA = '(max-width: 768px)'; // el mismo corte que usa styles.css para el menú

export function usePantallaAngosta() {
  const [angosta, setAngosta] = useState(() => window.matchMedia(CONSULTA).matches);

  useEffect(() => {
    const media = window.matchMedia(CONSULTA);
    const alCambiar = (e) => setAngosta(e.matches);
    media.addEventListener('change', alCambiar);
    return () => media.removeEventListener('change', alCambiar);
  }, []);

  return angosta;
}
