// Vite: el servidor de desarrollo (npm run dev) y el empaquetador para producción (npm run build).
// El plugin de React le enseña a Vite a entender JSX y recarga los componentes al guardar sin
// perder el estado de la pantalla.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // El mismo puerto que el backend tiene permitido en CORS (ORIGEN_CLIENTE en server/.env).
    port: 5173,
    strictPort: true,
  },
});
