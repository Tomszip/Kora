// Como useNavigate de React Router, pero el cambio de pantalla se hace con un fundido.
//
// flushSync obliga a React a dibujar la pantalla nueva en el momento (normalmente lo hace un
// instante después, agrupando cambios). Hace falta porque la View Transition saca la "foto nueva"
// apenas termina la función: si React todavía no dibujó, la foto sería la pantalla vieja.
import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { conTransicion } from '../utils/transicion';

export function useNavegarSuave() {
  const navegar = useNavigate();
  return useCallback((destino, opciones) => {
    conTransicion(() => flushSync(() => navegar(destino, opciones)));
  }, [navegar]);
}
