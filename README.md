<p align="center"><img src="client/public/favicon.svg" alt="Logo de Kora" width="72"></p>

# Kora — Gestor de Clientes (PW2)

## Carátula

- **Autores:** Tomas Lucero — Sofia Acosta
- **Materia:** Programación Web 2
- **Institución:** UCES – Tecnicatura en Programación de Sistemas
- **Fecha de presentación:** diciembre de 2026
- **Repositorio:** https://github.com/Tomszip/Kora

<p align="center"><img src="docs/capturas/01-dashboard.jpg" alt="Dashboard de Kora" width="820"></p>

---

## Índice

1. [Presentación del sistema](#1-presentación-del-sistema)
2. [Arquitectura y tecnologías](#2-arquitectura-y-tecnologías)
3. [Modelo de datos](#3-modelo-de-datos)
4. [Funcionalidades](#4-funcionalidades)
5. [Seguridad](#5-seguridad)
6. [API del backend](#6-api-del-backend)
7. [Bibliotecas de terceros](#7-bibliotecas-de-terceros)
8. [Manual de instalación (desde cero en otra PC)](#8-manual-de-instalación-desde-cero-en-otra-pc)
9. [Manual de uso](#9-manual-de-uso)
10. [Capturas de pantalla](#10-capturas-de-pantalla)
11. [Estructura del proyecto](#11-estructura-del-proyecto)
12. [Pruebas](#12-pruebas)

---

## 1. Presentación del sistema

**Kora** es un CRM (gestor de relación con clientes). Es el trabajo final de Programación Web 1 (PHP + Angular) **reescrito para Programación Web 2** con Node.js, Express, Sequelize y React.

Cualquier usuario registrado puede:

- llevar su **cartera de clientes**;
- registrar las **conversaciones** con cada cliente, como un chat;
- **subir contenido** (textos, imágenes y archivos) y **compartirlo con otros usuarios**, que busca por nombre o email. Quien lo recibe ve una campana con los nuevos.

El **administrador** además:

- hace el **ABM de usuarios** (alta, edición, rol, activación y baja);
- gestiona las **categorías** de contenido;
- **modera las publicaciones** de todos (ocultar, mostrar, eliminar);
- define el **nombre del sitio** y el **estilo por defecto**. Cada usuario puede además elegir su propio estilo.

**Diseño:** un fondo de ondas animado detrás de todo el sitio y paneles de "vidrio esmerilado" (*glassmorphism*): el menú, la barra superior y las tarjetas dejan ver el fondo desenfocado. Hay tres estilos: **Claro**, **Oscuro** y **Alto contraste**. Este último es para baja visión: las superficies son opacas y los bordes oscuros. El login y el registro toman el estilo del sitio, y al cambiar de estilo la pantalla se funde suavemente, sin parpadear.

---

## 2. Arquitectura y tecnologías

Dos aplicaciones independientes que se comunican por HTTP con JSON:

```mermaid
flowchart LR
  subgraph Navegador
    R["React 19 (SPA)<br/>Redux Toolkit · React Router<br/>axios · Bootstrap"]
  end
  subgraph "Servidor Node.js"
    E["Express 5<br/>rutas → middlewares → controladores"]
    S["Sequelize (ORM)"]
    U[("server/uploads<br/>archivos subidos")]
  end
  DB[("MySQL / MariaDB<br/>(XAMPP)")]
  R -- "HTTP + JSON<br/>Authorization: Bearer JWT" --> E
  E --> S --> DB
  E --> U
```

| Parte | Carpeta | Tecnologías | Puerto |
|---|---|---|---|
| **Frontend** | `client/` | React 19 con Vite, Redux Toolkit, React Router, axios, Bootstrap 5 | 5173 |
| **Backend (API REST)** | `server/` | Node.js, Express 5, Sequelize + mysql2, JWT, bcrypt, multer, helmet | 3000 |
| **Base de datos** | — | MySQL / MariaDB (la de XAMPP) | 3306 |

**Cómo viaja un pedido**, por ejemplo al iniciar sesión y después pedir los clientes:

```mermaid
sequenceDiagram
  actor U as Usuario
  participant R as React (Redux + axios)
  participant A as API Express
  participant D as MySQL
  U->>R: email y contraseña
  R->>A: POST /api/auth/login
  A->>D: busca el usuario (Sequelize)
  A->>A: compara con bcrypt y firma un JWT
  A-->>R: { token, usuario }
  R->>R: guarda la sesión en Redux y localStorage
  U->>R: entra a Clientes
  R->>A: GET /api/clientes + Authorization: Bearer token
  A->>A: middleware: verifica el JWT y relee el usuario
  A->>D: SELECT ... WHERE usuario_id = ?
  A-->>R: [ clientes ]
  R-->>U: dibuja la tabla
```

Cambios principales respecto de PW1:

| | PW1 | PW2 |
|---|---|---|
| Backend | PHP nativo | Node.js + Express |
| Acceso a datos | SQL a mano con PDO | Sequelize (ORM), con modelos y asociaciones |
| Sesión | Token guardado en una tabla | **JWT** firmado; no se guarda en la base |
| Frontend | Angular | **React** + **Redux** |
| Instalador | Página web en PHP | Script de consola: `npm run instalar` |
| Configuración | `config.php` | `.env` con dotenv, fuera de git |

---

## 3. Modelo de datos

8 tablas, definidas como modelos de Sequelize en `server/src/models/`. El instalador las crea solo.

```mermaid
erDiagram
  usuarios ||--o{ clientes : "tiene"
  clientes ||--o{ conversaciones : "tiene"
  conversaciones ||--o{ mensajes : "contiene"
  usuarios ||--o{ contenidos : "sube"
  categorias |o--o{ contenidos : "clasifica"
  contenidos ||--o{ contenidos_compartidos : "se comparte"
  usuarios ||--o{ contenidos_compartidos : "recibe"
  temas |o--o{ usuarios : "tema personal"
  temas ||--|| configuracion : "tema del sitio"
```

| Tabla | Para qué sirve |
|---|---|
| `usuarios` | Cuentas: rol (`admin` / `usuario`), estado (`activo` / `inactivo`), contraseña con hash bcrypt y tema personal (`NULL` = usa el del sitio). |
| `clientes` | Cartera de cada usuario: contacto, empresa, estado, valor de negocios, último contacto. |
| `conversaciones` | Registro de lo hablado con cada cliente, con estado `nuevo` / `en-curso` / `cerrado`. |
| `mensajes` | Los mensajes de cada conversación. |
| `categorias` | Categorías de contenido. Las administra el admin; el instalador crea Precios, Marketing y Documentos. |
| `contenidos` | Publicaciones de texto, imagen o archivo, con estado `visible` / `oculto` para la moderación. |
| `contenidos_compartidos` | Relación N:M entre contenido y destinatario. La columna `leido` alimenta la campana. |
| `temas` / `configuracion` | Los 3 estilos (Claro, Oscuro, Alto contraste) y la fila única con el nombre y el tema del sitio. |

Al borrar un usuario se borran en cascada sus clientes, conversaciones, mensajes y contenidos, y también los archivos del disco. Al borrar una categoría, sus contenidos quedan sin categoría: no se borran.

---

## 4. Funcionalidades

| Pantalla | Quién | Qué permite |
|---|---|---|
| Login / Registro | Todos | Crear cuenta e iniciar sesión. |
| Dashboard | Todos | Métricas propias, actividad reciente con enlaces y últimos archivos. |
| Clientes | Todos | ABM de la cartera propia, con buscador y estados. Cada dato tiene un signo **?** que explica qué es. El valor de negocios es opcional, pero si se carga es de al menos $ 1.000. No se puede repetir el email de un cliente dentro de la misma cartera. |
| Conversaciones | Todos | Chat por cliente: Enter envía y Shift+Enter baja de línea. Estados nuevo, en curso y cerrado (cerrado no acepta mensajes). |
| Mis Contenidos | Todos | Subir texto, imagen o archivo, con categoría. Compartir buscando usuarios y dejar de compartir con cada uno. Pestaña "Compartido conmigo" y descarga. |
| Campana y buscador | Todos | La campana cuenta lo compartido sin leer. El buscador encuentra clientes, contenidos y, si sos admin, usuarios. |
| Usuarios | Admin | ABM con filtros por rol y estado. Desactivar corta la sesión enseguida. |
| Categorías | Admin | ABM. No permite nombres repetidos. |
| Moderación | Admin | Todas las publicaciones, con filtros. Ocultar y mostrar (reversible) o eliminar. |
| Mi perfil | Todos | Se entra tocando el usuario al pie del menú. Datos personales, cambio de contraseña, tema propio y cerrar sesión. |
| Configuración | Admin | Nombre del sitio y tema por defecto (el del login y el de quien no eligió uno propio). |

---

## 5. Seguridad

- **Contraseñas** guardadas con **bcrypt** (hash con sal). Nunca se devuelven ni se guardan en texto plano.
- **JWT** firmado con un secreto aleatorio que genera el instalador. Si alguien modifica el token, la firma no coincide y el backend responde 401.
- **Límite de intentos** (*express-rate-limit*): después de 10 intentos fallidos de login en 15 minutos desde la misma IP, el backend responde 429 sin revisar la contraseña. Frena a quien prueba claves al azar (fuerza bruta). Lo mismo para la contraseña actual en "Mi perfil".
- **Cambiar el email o la contraseña** desde "Mi perfil" pide la contraseña actual: una sesión olvidada abierta no alcanza para quedarse con la cuenta.
- En **cada pedido** el backend relee el usuario: si fue desactivado o borrado, la sesión se corta aunque el token siga vigente.
- **Permisos en el backend**, no solo en la pantalla:
  - `requerirAutenticacion` responde 401 sin token;
  - `requerirAdmin` responde 403 si no sos admin;
  - los recursos de otro usuario responden 404, así no se revela que existen.
- **Validación** de todos los datos en el backend: tipos, largos, ids y valores permitidos. El admin no puede quitarse el rol ni borrarse a sí mismo, para que el sitio nunca quede sin administrador.
- **Archivos:**
  - límite de 10 MB y lista de extensiones permitidas;
  - el backend verifica los primeros bytes del archivo (*magic number*): un PDF renombrado a `.jpg` se rechaza;
  - se guardan con un nombre aleatorio y **solo se entregan con token** a quien tiene permiso (autor, destinatario o admin).
- **Sin inyección SQL:** Sequelize arma las consultas con parámetros.
- **Sin XSS:** React escapa todo lo que dibuja, y el proyecto no usa `dangerouslySetInnerHTML`.
- **Configuración:**
  - CORS abierto solo al origen del frontend;
  - **encabezados de seguridad** con *helmet*: `X-Content-Type-Options: nosniff`, `Content-Security-Policy`, `X-Frame-Options` (nadie mete la API en un iframe), `Strict-Transport-Security`, `Referrer-Policy` y `Cross-Origin-Resource-Policy` (solo el propio sitio pide los archivos);
  - cabecera `x-powered-by` desactivada;
  - cuerpo JSON limitado a 100 KB;
  - el `.env` con los secretos nunca se sube a git.

---

## 6. API del backend

Todas las rutas empiezan con `/api`. Las marcadas 🔓 no piden token y las 👑 son solo para el admin; el resto pide un usuario logueado.

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/registro` 🔓 | Crear cuenta |
| POST | `/auth/login` 🔓 | Iniciar sesión (devuelve el JWT) |
| GET | `/auth/yo` | Usuario del token |
| PUT | `/auth/perfil` | Editar mi nombre, email y contraseña |
| GET / POST | `/clientes` | Listar / crear clientes propios |
| GET / PUT / DELETE | `/clientes/:id` | Ver / editar / borrar uno |
| GET / POST | `/conversaciones` | Listar / abrir con un cliente |
| GET | `/conversaciones/:id` | Ver una |
| PATCH | `/conversaciones/:id/estado` | Cambiar estado |
| GET / POST | `/conversaciones/:id/mensajes` | Leer / enviar mensajes |
| GET / POST | `/contenidos` | Mis contenidos / subir (multipart) |
| DELETE | `/contenidos/:id` | Borrar (autor o admin) |
| POST | `/contenidos/:id/compartir` | Compartir con usuarios |
| DELETE | `/contenidos/:id/compartir/:usuarioId` | Dejar de compartir con uno |
| GET | `/contenidos/:id/archivo` | Ver o descargar el archivo (con permisos) |
| GET | `/contenidos/compartidos` | Compartidos conmigo |
| GET | `/contenidos/compartidos/no-leidos` | Contador de la campana |
| PATCH | `/contenidos/compartidos/leidos` | Marcar como leídos |
| GET | `/contenidos/todos` 👑 | Moderación (`?usuarioId=` filtra) |
| PATCH | `/contenidos/:id/estado` 👑 | Ocultar / mostrar |
| GET | `/usuarios/buscar?q=` | Buscar con quién compartir |
| GET / POST | `/usuarios` 👑 | Listar / crear |
| GET / PUT / DELETE | `/usuarios/:id` 👑 | Ver / editar / borrar |
| GET | `/categorias` | Listar |
| POST / PUT / DELETE | `/categorias[/:id]` 👑 | Crear / editar / borrar |
| GET | `/dashboard` | Métricas y actividad del usuario |
| GET | `/busqueda?q=` | Buscador global |
| GET | `/configuracion` 🔓 | Nombre y tema del sitio |
| PUT | `/configuracion` 👑 | Cambiarlos |
| GET | `/temas` | Lista de temas |
| GET / PUT | `/temas/mio` | Mi tema (`null` = el del sitio) |

Códigos de respuesta usados:

| Código | Significado |
|---|---|
| 200 | OK |
| 201 | Creado |
| 204 | Sin contenido |
| 400 | Dato inválido |
| 401 | Sin sesión o token inválido |
| 403 | Sin permiso, o cuenta inactiva al iniciar sesión |
| 404 | No existe o no es tuyo |
| 409 | Conflicto: email o nombre repetido (usuarios, categorías, clientes de una misma cartera), conversación cerrada |
| 429 | Demasiados intentos fallidos: esperar 15 minutos |

---

## 7. Bibliotecas de terceros

Todas se instalan con `npm install`; las versiones exactas quedan en cada `package-lock.json`.

**Backend (`server/`)**

| Biblioteca | Versión | Para qué se usa |
|---|---|---|
| [express](https://expressjs.com) | 5.3 | Servidor HTTP, rutas y middlewares de la API. |
| [sequelize](https://sequelize.org) | 6.37 | ORM: modelos, asociaciones, consultas con parámetros y transacciones. |
| [mysql2](https://github.com/sidorares/node-mysql2) | 3.27 | Driver de MySQL que usa Sequelize. |
| [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken) | 9.0 | Firmar y verificar los JWT de sesión. |
| [bcryptjs](https://github.com/dcodeIO/bcrypt.js) | 3.0 | Hash de contraseñas. |
| [multer](https://github.com/expressjs/multer) | 2.5 | Recibir archivos en formularios multipart. |
| [cors](https://github.com/expressjs/cors) | 2.8 | Permitir solo al frontend consumir la API desde el navegador. |
| [helmet](https://helmetjs.github.io) | 9.0 | Encabezados HTTP de seguridad en todas las respuestas. |
| [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) | 8.7 | Limitar los intentos fallidos de login (fuerza bruta). |
| [dotenv](https://github.com/motdotla/dotenv) | 18.0 | Leer la configuración y los secretos del archivo `.env`. |

**Frontend (`client/`)**

| Biblioteca | Versión | Para qué se usa |
|---|---|---|
| [react](https://react.dev) + react-dom | 19.3 | Interfaz con componentes y hooks. |
| [@reduxjs/toolkit](https://redux-toolkit.js.org) | 2.16 | Estado global: sesión, configuración del sitio y campana. |
| [react-redux](https://react-redux.js.org) | 9.3 | Conectar React con el store: `useSelector`, `useDispatch`. |
| [react-router-dom](https://reactrouter.com) | 7.18 | Rutas de la SPA, rutas protegidas y parámetros en la URL. |
| [axios](https://axios-http.com) | 1.22 | Pedidos HTTP; un interceptor agrega el token y otro cierra la sesión ante un 401. |
| [bootstrap](https://getbootstrap.com) | 5.3 | Grilla, formularios y componentes de estilo. |
| [bootstrap-icons](https://icons.getbootstrap.com) | 1.13 | Íconos. |
| [vite](https://vite.dev) + @vitejs/plugin-react | 8.4 / 6.3 | Servidor de desarrollo y compilación (solo en desarrollo). |

El diseño no suma librerías: usa funciones que ya trae el navegador.

| Función del navegador | Para qué se usa |
|---|---|
| `<canvas>` | Dibujar las ondas del fondo (`componentes/OndasFondo.jsx`), 30 cuadros por segundo. Se pausan con la pestaña oculta y quedan quietas si el sistema pide "reducir movimiento". |
| `backdrop-filter` (CSS) | El efecto vidrio: desenfoca lo que está detrás de cada panel. |
| `color-mix()` (CSS) | Hacer semitransparente el color de superficie de cada tema sin escribir colores aparte. |
| View Transitions API | El fundido al cambiar de tema (`hooks/useTemaActivo.js`) y al cambiar de pantalla, entrar y salir (`utils/transicion.js`). Si el navegador no la tiene, el cambio es directo. |
| SVG | El logo (`componentes/LogoKora.jsx` y `public/favicon.svg`): nítido en cualquier tamaño. |

**Controles propios.** Los controles del navegador se dibujan con el estilo del sistema operativo y no siguen al tema, así que se reemplazaron por componentes propios en `componentes/controles/`, sin librerías:

| Componente | Reemplaza a | Detalle |
|---|---|---|
| `Selector` | `<select>` | Mismo contrato que el nativo (`name`, `value`, `onChange`). Se maneja con flechas, Enter y Escape (patrón *combobox* de WAI-ARIA). |
| `SelectorFecha` | `<input type="date">` | Calendario con lunes primero, máximo "hoy" y botones Borrar / Hoy. Teclado completo (flechas, RePág/AvPág). |
| `CampoNumero` | flechitas de `<input type="number">` | Prefijo `$` y botones propios de sumar y restar; no acepta signo menos. |
| `Ayuda` | — | Signo **?** con cartel explicativo (mouse, toque o Tab). |
| `CartelesTitulo` | cartel nativo del atributo `title` | Un solo componente atiende todos los `title` del sitio con un cartel con el estilo del tema. |

El input de archivo queda invisible y su etiqueta hace de botón ("Elegir archivo" con el nombre y el tamaño del elegido).

---

## 8. Manual de instalación (desde cero en otra PC)

### 8.1 Programas necesarios (una sola vez)

| Programa | Dónde se baja | Nota |
|---|---|---|
| **XAMPP** | https://www.apachefriends.org | Solo se usa **MySQL**; Apache no hace falta. |
| **Node.js 22 LTS** (o 20.19+) | https://nodejs.org | Trae `npm`. Comprobar con `node -v` en una consola nueva. |
| **Git** | https://git-scm.com | Para clonar el repositorio. |

### 8.2 Paso a paso

Hacen falta **tres cosas abiertas al mismo tiempo**: MySQL, la consola del backend y la consola del frontend.

**Paso 1 — Encender MySQL.** Abrir el *XAMPP Control Panel* y tocar **Start** en la fila **MySQL**. Tiene que quedar en verde.

**Paso 2 — Bajar el proyecto.** Abrir una consola (PowerShell o CMD) en la carpeta donde se quiera guardar, por ejemplo el Escritorio:

```powershell
git clone https://github.com/Tomszip/Kora.git
cd Kora
```

**Paso 3 — Instalar las dependencias** de las dos partes. Se hace una sola vez y tarda uno o dos minutos:

```powershell
cd server
npm install
cd ..\client
npm install
cd ..
```

**Paso 4 — Instalar el sitio** (crea la base, las tablas y el administrador). Desde la carpeta `server`:

```powershell
cd server
npm run instalar
```

El instalador pregunta lo siguiente; **Enter** acepta el valor entre corchetes:

| Pregunta | Qué responder |
|---|---|
| Servidor, Puerto, Usuario | Enter, Enter, Enter (`localhost`, `3306`, `root`) |
| Clave | Enter: en XAMPP el usuario root no tiene clave |
| Nombre de la base | Enter (`kora`) u otro nombre |
| Nombre del sitio | El que se quiera, por ejemplo `Kora` |
| Tema por defecto | `1` (Claro), `2` (Oscuro) o `3` (Alto contraste) |
| Administrador | Nombre, email y contraseña (dos veces). **Con esos datos se entra después.** |

Al final dice `✓ Instalación completa`. El instalador escribe `server/.env` con la conexión y un secreto JWT aleatorio.

**Paso 5 — Levantar el backend.** En la **misma consola**, dentro de `server`:

```powershell
npm run dev
```

Tiene que mostrar `API de Kora escuchando en http://localhost:3000/api`. **Esta consola queda ocupada: no la cierres.**

**Paso 6 — Levantar el frontend.** Abrir **otra consola nueva**, ir a la carpeta `client` del proyecto y ejecutar:

```powershell
cd Kora\client
npm run dev
```

(Si la consola se abrió en otra carpeta, primero `cd` hasta donde se clonó el proyecto.) Vite muestra `Local: http://localhost:5173/`. **Esta consola también queda abierta.**

**Paso 7 — Entrar.** Abrir **http://localhost:5173** en el navegador y entrar con el email y la contraseña del administrador del paso 4.

**Opcional — Datos de demostración.** Para mostrar el sitio con contenido, en una consola dentro de `server` (con el sitio ya instalado):

```powershell
npm run demo
```

Crea cuatro usuarios de demo (`lucia@kora.demo`, `martin@kora.demo`, `valentina@kora.demo` y `diego@kora.demo`, este último inactivo), todos con la contraseña `demo1234`, con clientes en los cuatro estados, conversaciones con mensajes, contenidos de texto, una imagen y un PDF compartidos entre ellos (la campana muestra número) y un contenido oculto para ver en Moderación. Al administrador solo le comparte dos contenidos. Se puede correr varias veces: borra los usuarios `@kora.demo` anteriores con todos sus datos y los vuelve a crear, sin tocar ninguna otra cuenta.

### 8.3 Resumen: qué corre en cada lugar

| Dónde | Comando | Queda corriendo en |
|---|---|---|
| XAMPP Control Panel | Start en MySQL | puerto 3306 |
| Consola 1, carpeta **`server`** | `npm run dev` | http://localhost:3000 (API) |
| Consola 2, carpeta **`client`** | `npm run dev` | http://localhost:5173 (la página) |

Para **apagar**: `Ctrl + C` en cada consola, y **Stop** en MySQL desde XAMPP. No cierres XAMPP a la fuerza con MySQL encendido: puede dañar sus tablas internas.

Para **volver a usarla otro día**: Start en MySQL y luego los pasos 5 a 7. Instalar no hace falta otra vez.

### 8.4 Abrirla desde un celular (opcional)

El celular tiene que estar conectado al **mismo wifi** que la PC.

1. En la consola 2 (carpeta `client`), en lugar de `npm run dev` usar:
   ```powershell
   npm run dev:red
   ```
   Vite muestra dos direcciones. La que importa es la de **`Network`**, por ejemplo `http://192.168.0.19:5173/`.
2. Si Windows pregunta si permite que **Node.js** acceda a la red, tocar **Permitir** (redes privadas).
3. En el navegador del celular, abrir la dirección de `Network` y entrar como siempre.

No hace falta tocar nada más. La página busca la API en la misma IP desde la que se abrió (puerto 3000), y el backend acepta páginas de la red local (192.168.x.x, 10.x.x.x, 172.16–31.x.x) en el puerto del frontend.

### 8.5 Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| El instalador dice "MySQL no está escuchando" | MySQL apagado | Start en XAMPP |
| `"node" no se reconoce como comando` | Node no instalado, o consola abierta antes de instalarlo | Instalar Node y abrir una consola nueva |
| La página dice "Sitio no disponible" | El backend no está corriendo o falta instalar | Paso 5, o paso 4 |
| La base ya tiene un sitio instalado | Se corrió el instalador dos veces sobre la misma base | Usar otro nombre de base, o borrarla en phpMyAdmin |
| Error de CORS en la consola del navegador | El frontend abrió en otro puerto (por ejemplo 5174) porque el 5173 estaba ocupado | Cerrar el otro `npm run dev` y volver a levantarlo |
| El celular no abre la página, o dice "No se puede conectar con el servidor" | Otra red wifi, o el firewall de Windows bloquea a Node | Revisar el wifi. En *Firewall de Windows → Permitir una aplicación*, tildar **Node.js** en **Privada**, y que la red de la PC esté marcada como **Privada** |
| El fondo animado va a los saltos | PC sin aceleración de video, o "Ahorro de batería" activado | Activar la aceleración por hardware del navegador, o elegir el tema **Alto contraste** (sin vidrio) |

---

## 9. Manual de uso

1. **Crear una cuenta:** en la pantalla de inicio, "Registrate". También la puede crear el admin desde Usuarios.
2. **Clientes:** "Nuevo cliente", completar y guardar. El lápiz edita y el tacho borra (con confirmación).
3. **Conversaciones:** "Nueva conversación" y elegir el cliente. Escribir y Enter. Con los botones del encabezado se marca *en curso*, se *cierra* o se *reabre*.
4. **Mis Contenidos:** elegir tipo (texto, imagen o archivo), título y categoría, y "Subir contenido". Para compartir, tocar el ícono de compartir, buscar a la persona por nombre o email, marcarla y "Compartir". Con la ✕ junto a cada nombre en "Ya lo tienen" se le saca el acceso.
5. **Lo que te comparten:** la campana de arriba muestra cuántos hay sin leer; al tocarla se abre "Compartido conmigo", donde se puede descargar cada uno.
6. **Buscador de arriba:** encuentra clientes y contenidos (el admin también usuarios) y lleva a cada uno.
7. **Mi perfil:** tocar el nombre al pie del menú. Ahí se cambian nombre y email (el email pide la contraseña actual), la contraseña, el tema propio (o "usar el del sitio") y se cierra la sesión. Si alguien olvidó su contraseña, el admin le pone una nueva desde Usuarios.
8. **Solo admin:**
   - **Usuarios:** crear, editar rol y estado, cambiar contraseña o eliminar.
   - **Categorías:** ABM.
   - **Moderación:** ocultar, mostrar o eliminar cualquier publicación.
   - **Configuración:** nombre del sitio y tema por defecto.

---

## 10. Capturas de pantalla

| | |
|---|---|
| **Login** <br><img src="docs/capturas/00-login.jpg" width="400"> | **Login con el tema oscuro** <br><img src="docs/capturas/11-login-oscuro.jpg" width="400"> |
| **Dashboard** <br><img src="docs/capturas/01-dashboard.jpg" width="400"> | **Clientes** <br><img src="docs/capturas/02-clientes.jpg" width="400"> |
| **Conversaciones** <br><img src="docs/capturas/03-conversaciones.jpg" width="400"> | **Mis Contenidos** <br><img src="docs/capturas/04-contenidos.jpg" width="400"> |
| **Compartir (con la ✕ para dejar de compartir)** <br><img src="docs/capturas/05-compartir.jpg" width="400"> | **Usuarios (admin)** <br><img src="docs/capturas/06-usuarios.jpg" width="400"> |
| **Moderación (admin)** <br><img src="docs/capturas/07-moderacion.jpg" width="400"> | **Configuración** <br><img src="docs/capturas/08-configuracion.jpg" width="400"> |
| **Dashboard con el tema oscuro** <br><img src="docs/capturas/09-oscuro.jpg" width="400"> | **Mi perfil** <br><img src="docs/capturas/12-perfil.jpg" width="400"> |
| **Nuevo cliente: selector, importe, signos ? y calendario propios** <br><img src="docs/capturas/13-formulario-cliente.jpg" width="400"> | |

<p align="center"><b>En el celular: login, Dashboard y menú desplegable</b><br><img src="docs/capturas/10-celular.jpg" width="620"></p>

---

## 11. Estructura del proyecto

```
Kora/
├── server/                      API REST (Node + Express)
│   ├── scripts/instalar.js      instalador de consola (npm run instalar)
│   ├── scripts/demo.js          datos de demostración (npm run demo)
│   ├── src/
│   │   ├── app.js / index.js    armado de Express y arranque del servidor
│   │   ├── config/              lectura del .env
│   │   ├── db/                  conexión, creación de tablas e instalación
│   │   ├── models/              modelos de Sequelize y sus asociaciones
│   │   ├── routes/              qué URL va a qué controlador
│   │   ├── middlewares/         autenticación, permisos, validaciones, subida, errores
│   │   ├── controllers/         la lógica de cada recurso
│   │   └── utils/               JWT, bcrypt, archivos, validación
│   ├── pruebas/                 pruebas automáticas (npm test)
│   ├── uploads/                 archivos subidos (no van a git)
│   └── .env.example             modelo del .env (el real lo genera el instalador)
└── client/                      SPA en React (Vite)
    ├── index.html               aplica el último tema antes de que arranque React
    ├── public/                  favicon.svg (logo) y temas/ (hojas de los 3 temas)
    └── src/
        ├── main.jsx / App.jsx   arranque, store y rutas
        ├── store/               slices de Redux: sesión, sitio, campana
        ├── api/                 instancia de axios con interceptores
        ├── rutas/               RutaProtegida (sesión y rol)
        ├── layout/              estructura con menú y barra superior
        ├── paginas/             una por pantalla
        ├── componentes/         piezas reutilizables (formularios, paneles, menú, logo, ondas)
        │   └── controles/       Selector, SelectorFecha, CampoNumero, Ayuda, CartelesTitulo
        ├── hooks/               useDatos, useTemaActivo, usePantallaAngosta, useNavegarSuave
        └── utils/               formato (Intl) y transición entre pantallas
```

---

## 12. Pruebas

El backend tiene **54 pruebas automáticas**. Levantan la API real y le hacen pedidos HTTP: login, perfil, permisos, aislamiento entre usuarios, validaciones, clientes duplicados, archivos, compartir y dejar de compartir, moderación, temas, encabezados de seguridad y límite de intentos.

```powershell
cd server
npm test
```

Usan la base configurada en `server/.env`. Crean sus propios usuarios y los borran al terminar.

Además se probó el recorrido completo en el navegador sobre una instalación hecha desde un clon limpio del repositorio, como usuario común y como administrador.

## 13. Mejoras a futuro

Quedaron afuera a propósito, porque agregan dependencias externas o riesgo el día de la presentación:

- **Recuperar la contraseña por email:** hoy la restablece el administrador desde Usuarios. Hacerlo por correo necesita un servidor SMTP, un token de un solo uso con vencimiento y una pantalla para elegir la nueva contraseña.
- **Aviso de posibles duplicados:** además del email, avisar (sin bloquear) cuando ya existe un cliente con el mismo nombre y empresa.
- **Ventanas de confirmación propias:** las confirmaciones de borrado todavía usan la del navegador (`window.confirm`).
- **Paginación** en las listas de clientes, contenidos y usuarios, para carteras muy grandes.
- **Exportar** la cartera de clientes a CSV o Excel.
