# Guía de despliegue de La Llorería

**Para quien no sepa nada de tecnología.** Esta guía te lleva de la mano desde
descargar el código de GitHub hasta tener la aplicación funcionando en internet,
explicando qué significa cada cosa que escribes.

No hace falta que entiendas nada de programación. Solo hay que copiar comandos
con cuidado y leer lo que sale en pantalla.

---

## Índice

- [Parte 0 — Entender qué estamos montando](#parte-0--entender-qué-estamos-montando)
- [Parte 1 — Instalarlo en tu ordenador (local)](#parte-1--instalarlo-en-tu-ordenador-local)
- [Parte 2 — Dar de alta los servicios externos](#parte-2--dar-de-alta-los-servicios-externos)
- [Parte 3 — Desplegarlo en IONOS (internet)](#parte-3--desplegarlo-en-ionos-internet)
- [Parte 4 — Actualizar la app cuando cambies algo](#parte-4--actualizar-la-app-cuando-cambies-algo)
- [Parte 5 — Copias de seguridad](#parte-5--copias-de-seguridad)
- [Parte 6 — Si algo va mal](#parte-6--si-algo-va-mal)
- [Anexo — Chuleta de comandos](#anexo--chuleta-de-comandos)

---

# Parte 0 — Entender qué estamos montando

## 0.1. Las tres piezas de La Llorería

Imagina un restaurante:

| Pieza | En el restaurante sería… | En La Llorería es… |
|---|---|---|
| **Frontend** | El comedor: mesas, carta, decoración. Lo que ve el cliente. | La web que ves en el móvil: los botones, las gráficas, los emojis |
| **Backend** | La cocina: recibe comandas, prepara los platos | Un programa que recibe peticiones («guarda este lloro») y responde |
| **Base de datos** | El almacén: donde está la comida guardada | Donde se guardan los lloros, usuarios, insignias… para siempre |

Las tres tienen que estar funcionando a la vez. Si la cocina cierra, el comedor
se queda sin platos: la web se ve pero no carga nada.

## 0.2. Glosario: todas las palabras raras

Léelo por encima ahora y vuelve cuando te encuentres una palabra.

**Terminal (o consola)**
: Una ventana negra donde escribes órdenes en vez de hacer clic. Da respeto al
  principio, pero solo es "escribir una orden y pulsar Enter". En Mac se llama
  *Terminal*, en Windows *PowerShell*.

**Comando**
: Una orden que escribes en la terminal. Por ejemplo `ls` significa "enséñame
  los archivos de esta carpeta".

**Repositorio (o "repo")**
: La carpeta con todo el código del proyecto. El tuyo vive en GitHub, en
  `github.com/muya03/LaLLoreria`.

**Git**
: El programa que descarga y sincroniza el código. Es como un Dropbox para
  programadores, pero que guarda el historial de todos los cambios.

**Clonar**
: Descargar el repositorio a tu ordenador por primera vez.

**Node.js**
: El motor que hace funcionar este proyecto. JavaScript es el idioma del
  proyecto; Node.js es quien lo entiende y lo ejecuta. Sin Node.js no arranca
  nada.

**pnpm**
: El gestor de "piezas prestadas". La app usa código de otra gente (mapas,
  gráficas, calendarios…). pnpm se encarga de descargar todas esas piezas.

**Dependencias**
: Esas piezas prestadas. Son unas cuantas: ocupan un rato en descargarse.

**Compilar (o "build")**
: Traducir el código que escriben los programadores a una versión optimizada y
  comprimida que el navegador entiende rápido. Como pasar de un manuscrito a un
  libro impreso.

**Servidor**
: Un ordenador que está siempre encendido y conectado a internet, esperando
  visitas. No tiene pantalla ni teclado: le hablas desde el tuyo.

**VPS (Servidor Privado Virtual)**
: Un ordenador alquilado en un centro de datos. "Virtual" porque en realidad es
  un trozo de una máquina grande, pero para ti se comporta como si fuera tuyo
  entero. Esto es lo que vamos a alquilar en IONOS.

**SSH**
: La forma de conectarte a ese servidor lejano desde tu ordenador. Abres tu
  terminal, escribes una orden, y a partir de ahí lo que escribes se ejecuta
  **en el servidor**, no en tu ordenador. Como un mando a distancia.

**IP**
: La "dirección postal" numérica de un ordenador en internet. Algo como
  `85.215.44.12`. Tu servidor tendrá una.

**Dominio**
: El nombre bonito que sustituye a la IP: `lalloreria.com`. Hay que decirle al
  dominio a qué IP apuntar.

**DNS**
: La agenda de contactos de internet: traduce `lalloreria.com` → `85.215.44.12`.

**nginx** (se pronuncia "engine-x")
: Un portero. Recibe todas las visitas a tu dominio y decide a quién se las
  pasa: las peticiones normales al frontend, y las que empiezan por `/api` a la
  cocina (el backend).

**Proxy inverso**
: El nombre técnico de lo que hace nginx: estar delante y repartir el tráfico.

**HTTPS / SSL / certificado**
: El candado del navegador. Cifra la conexión para que nadie por el camino pueda
  leer las contraseñas. **Es obligatorio**: sin él, Clerk (el login) no funciona
  y las notificaciones push tampoco.

**Let's Encrypt**
: Una organización que regala certificados HTTPS. Los usaremos.

**systemd**
: El "encargado de turno" de Linux. Se asegura de que tu backend esté siempre
  encendido: si se cae, lo levanta; si reinicias el servidor, lo arranca solo.

**Variables de entorno**
: Un archivo de ajustes secretos (contraseñas, claves) que se guarda **fuera**
  del código, para que no acaben publicadas en GitHub. Es el archivo `.env`.

**Puerto**
: Un número que identifica un programa dentro de un ordenador. Como el número de
  extensión de un teléfono de empresa. El backend usará el `8080`.

## 0.3. Muy importante sobre IONOS: qué hay que contratar

⚠️ **El "Hosting Web" normal de IONOS NO sirve para este proyecto.**

Ese producto (el barato, de 4-8 €/mes) está pensado para webs de WordPress y
solo sabe ejecutar un lenguaje llamado PHP. La Llorería está hecha en Node.js,
que ese plan no ejecuta. Si lo contratas, **no vas a poder instalar nada** y
habrás tirado el dinero.

**Lo que necesitas es un VPS** (IONOS lo llama *VPS* o *Cloud Server*). Ahí eres
el dueño de la máquina entera y puedes instalar lo que quieras.

| Producto IONOS | ¿Sirve? | Precio orientativo |
|---|---|---|
| Hosting Web / WordPress | ❌ No | 4-10 €/mes |
| **VPS Linux** | ✅ **Sí — es este** | desde ~5 €/mes |
| Cloud Server | ✅ Sí (más caro y flexible) | variable |
| Servidor dedicado | ✅ Sí (exagerado para esto) | desde 40 €/mes |

**Qué tamaño de VPS pedir:** mínimo **2 GB de RAM**. Con 1 GB el proceso de
compilar la web se queda sin memoria y falla. Si solo puedes con 1 GB, en la
[sección 3.5](#35-instalar-lo-necesario-en-el-servidor) te explico cómo añadir
"memoria de emergencia" (swap).

---

# Parte 1 — Instalarlo en tu ordenador (local)

Aquí montamos la app en tu propio ordenador. Sirve para dos cosas: probar que
todo funciona antes de pagar un servidor, y poder trastear sin miedo a romper
nada de lo que ven tus amigos.

> Si tienes prisa por publicarlo en internet, puedes saltar a la
> [Parte 2](#parte-2--dar-de-alta-los-servicios-externos). Pero hacerlo en local
> primero te ahorrará dolores de cabeza.

## 1.1. Instalar los programas necesarios

Necesitas cuatro cosas: **Git**, **Node.js**, **pnpm** y **Docker**.

### En Mac (incluidos los M1, M2, M3 y M4)

Abre la aplicación **Terminal** (búscala con `Cmd + Espacio` y escribe
"terminal").

> ℹ️ **Los Mac con chip M1 y posteriores usan una arquitectura llamada "Apple
> Silicon" (o `arm64`), distinta de la de los Mac antiguos de Intel.** Algunos
> programas se descargan en versiones diferentes según el chip. Donde importe, lo
> aviso. **Este proyecto funciona en Apple Silicon sin ninguna configuración
> especial** — más abajo hay una sección dedicada.

**1. Instala Git.** Ya viene con las herramientas de desarrollo de Apple:

```bash
xcode-select --install
```

Se abrirá una ventana pidiendo confirmación. Dale a *Instalar* y espera. Si te
dice que ya están instaladas, perfecto, sigue adelante.

**2. Instala Node.js.** La forma más sencilla y sin sorpresas:

- Ve a [nodejs.org/en/download](https://nodejs.org/en/download)
- Descarga el instalador **`.pkg` para macOS (Apple Silicon)**
- Ábrelo y dale a Siguiente hasta el final

> ⚠️ **Si prefieres usar Homebrew, cuidado con esta trampa.** El comando
> `brew install node@22` instala Node pero **no lo deja disponible**: al escribir
> `node --version` te dirá «command not found» y parecerá que no se ha instalado.
> Eso pasa porque las fórmulas con número de versión son *keg-only* (Homebrew las
> guarda aparte y no las enlaza). Si vas por ese camino hay que añadirlo al PATH
> a mano:
> ```bash
> brew install node@22
> echo 'export PATH="/opt/homebrew/opt/node@22/bin:$PATH"' >> ~/.zprofile
> source ~/.zprofile
> ```
> Con el instalador `.pkg` esto no hace falta.

**3. Instala pnpm:**

```bash
npm install -g pnpm
```

**4. Instala Docker Desktop:** ve a
[docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/)
y descarga **la versión para Apple Silicon** (la página suele ofrecer dos
botones: uno para chip Intel y otro para Apple Silicon — elige el segundo).
Ábrelo y déjalo funcionando: verás una ballenita en la barra de arriba.

### En Windows

**1. Instala Git:** descarga [git-scm.com/download/win](https://git-scm.com/download/win)
y dale a Siguiente en todo.

**2. Instala Node.js:** descarga la versión **LTS** de
[nodejs.org](https://nodejs.org/) y dale a Siguiente en todo.

**3. Instala Docker Desktop:** de
[docker.com/products/docker-desktop](https://www.docker.com/products/docker-desktop/).
Puede pedirte activar algo llamado WSL2; acepta.

**4. Abre PowerShell** (busca "PowerShell" en el menú de inicio) e instala pnpm:

```powershell
npm install -g pnpm
```

### Comprobar que todo está instalado

Escribe esto en la terminal:

```bash
git --version
node --version
pnpm --version
docker --version
```

Deben salir cuatro números de versión. **Node.js tiene que ser 20 o superior**
(por ejemplo `v22.11.0`). Si alguno da error de "command not found" / "no se
reconoce", ese programa no se instaló bien: repite su paso.

## 1.2. Descargar el código de GitHub

Elige dónde quieres guardarlo. Por ejemplo, en tu carpeta de documentos:

```bash
cd ~/Documents
git clone https://github.com/muya03/LaLLoreria.git
cd LaLLoreria
```

Qué acabas de hacer:
- `cd ~/Documents` → "métete en la carpeta Documentos" (`cd` = *change
  directory*, cambiar de carpeta)
- `git clone ...` → "descárgame el proyecto de GitHub"
- `cd LaLLoreria` → "métete en la carpeta que se acaba de crear"

> **Si el repositorio es privado**, Git te pedirá usuario y contraseña. La
> contraseña **no es la de tu cuenta de GitHub**: hay que crear un *token*. Ve a
> GitHub → tu foto arriba a la derecha → *Settings* → abajo del todo *Developer
> settings* → *Personal access tokens* → *Tokens (classic)* → *Generate new
> token*. Marca la casilla `repo`, genéralo y **cópialo en un sitio seguro
> ahora** (no lo vuelves a ver). Pega ese token cuando te pida la contraseña.

**A partir de aquí, todos los comandos se ejecutan dentro de esta carpeta.** Si
cierras la terminal y vuelves, acuérdate de hacer `cd ~/Documents/LaLLoreria`
otra vez.

## 1.3. Descargar las dependencias

```bash
pnpm install
```

Esto tarda unos minutos la primera vez. Está descargando cientos de piezas
prestadas. Verás mucho texto pasar: es normal. Si acaba sin decir "ERROR", bien.

> Puede salir un aviso amarillo que dice *"Ignored build scripts:
> @clerk/shared"* y sugiere ejecutar `pnpm approve-builds`. **Ignóralo.** Es una
> medida de seguridad de pnpm y la app funciona perfectamente sin ejecutar ese
> script.

### Nota para Mac con chip M1/M2/M3

Algunas piezas del proyecto (las que comprimen la web y los estilos) no son
JavaScript sino programas compilados, y **necesitan una versión distinta según
el chip**. Este proyecto ya trae registradas las versiones de Apple Silicon, así
que `pnpm install` descarga las correctas él solo. No hay que hacer nada
especial.

Si has usado el proyecto hace tiempo y te encuentras un archivo llamado
`pnpm-workspace.replit.yaml`, es un resto de un mecanismo antiguo que ya no se
usa: comprueba que `pnpm-workspace.yaml` sigue ahí y borra el otro.

## 1.4. Arrancar la base de datos

```bash
docker compose up -d
```

- `docker compose up` → "arranca los servicios definidos en el proyecto"
  (PostgreSQL, la base de datos)
- `-d` → "en segundo plano", para que te devuelva la terminal

Comprueba que está viva:

```bash
docker compose ps
```

Debe aparecer algo con estado `Up` o `healthy`. Si dice que no encuentra Docker,
es que Docker Desktop no está abierto: ábrelo y espera a que arranque.

> **Bonus:** también se instala *Adminer*, una web para curiosear la base de
> datos. Está en http://localhost:8888 (usuario `llorouser`, contraseña
> `lloropassword`, base de datos `lloroLog`, sistema *PostgreSQL*, servidor `db`).

## 1.5. Crear el archivo de ajustes (`.env`)

```bash
cp .env.example .env
```

`cp` = *copy*. Acabas de crear tu archivo de ajustes a partir de la plantilla.

Ábrelo con cualquier editor de texto. Desde la terminal:

```bash
open .env          # Mac
notepad .env       # Windows
```

De momento solo necesitas rellenar las claves de Clerk, que sacaremos en la
[Parte 2](#21-clerk--el-sistema-de-login-obligatorio). Vuelve aquí cuando las
tengas. Lo demás ya viene relleno para local.

Necesitas **además** un segundo archivo, para el frontend:

```bash
echo 'VITE_CLERK_PUBLISHABLE_KEY=pk_test_LA_QUE_TE_DE_CLERK' > artifacts/lloroapp/.env.local
```

> **¿Por qué dos archivos?** Las claves del servidor (`.env`) son secretas y
> nunca salen de él. La clave del frontend (`.env.local`) se incrusta en la web
> que descarga el navegador, así que es pública por diseño — por eso Clerk da dos
> claves distintas: la `pk_` (*publishable*, pública) y la `sk_` (*secret*, que
> **nunca** debe salir del servidor).

## 1.6. Crear las tablas de la base de datos

La base de datos está vacía. Hay que crear las "estanterías" donde irán los
datos:

```bash
pnpm run db:push
```

Si te pregunta algo, responde que sí. Al acabar dirá `Changes applied` o
similar.

> ⚠️ **Este comando hay que repetirlo cada vez que actualices el código**, por si
> se han añadido tablas nuevas.

## 1.7. Arrancar la app

Necesitas **dos terminales abiertas a la vez** (la cocina y el comedor).

**Terminal 1 — el backend (la cocina):**

```bash
cd ~/Documents/LaLLoreria
pnpm run dev:api
```

Espera a ver `Server listening`. **Deja esta ventana abierta.**

**Terminal 2 — el frontend (el comedor):**

Abre una ventana nueva de terminal (`Cmd+N` en Mac, o pestaña nueva) y:

```bash
cd ~/Documents/LaLLoreria
pnpm run dev:web
```

Verás una dirección tipo `http://localhost:3000`.

**Abre esa dirección en tu navegador.** Ya está funcionando en tu ordenador. 🎉

Para pararlo, pulsa `Ctrl + C` en cada terminal.

---

# Parte 2 — Dar de alta los servicios externos

La Llorería usa servicios de otras empresas para cosas que no merece la pena
programar desde cero. Solo **uno es obligatorio**; los demás, si no los
configuras, simplemente desactivan su función sin romper nada.

| Servicio | Para qué | ¿Obligatorio? | Precio |
|---|---|---|---|
| **Clerk** | Login y registro de usuarios | ✅ **Sí** | Gratis hasta 10.000 usuarios |
| **Cloudflare R2** | Guardar las fotos | Recomendado | Gratis hasta 10 GB |
| **Resend** | Enviar correos de invitación | Opcional | Gratis 3.000/mes |
| **Anthropic** | Poemas del Calm Corner con IA | Opcional | De pago por uso |
| **VAPID** | Notificaciones al móvil | Opcional | Gratis (lo generas tú) |

## 2.1. Clerk — el sistema de login (OBLIGATORIO)

Clerk gestiona las cuentas: registro, contraseñas, "he olvidado mi contraseña",
entrar con Google… Sin esto la app no arranca.

1. Entra en [dashboard.clerk.com](https://dashboard.clerk.com) y crea una cuenta.
2. Pulsa **Create application**.
3. Ponle de nombre `La Lloreria`.
4. Marca los métodos de acceso que quieras: **Email** y, si te apetece, **Google**.
5. Pulsa **Create application**.
6. Te llevará a una pantalla con las claves. Ve a **API Keys** en el menú lateral.
7. Copia las dos claves:
   - **Publishable key** — empieza por `pk_test_…`
   - **Secret key** — empieza por `sk_test_…` (pulsa el ojito para verla)

Pégalas en tu archivo `.env`:

```env
CLERK_PUBLISHABLE_KEY=pk_test_lo_que_te_haya_dado
CLERK_SECRET_KEY=sk_test_lo_que_te_haya_dado
```

Y la publishable **también** en `artifacts/lloroapp/.env.local`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_lo_que_te_haya_dado
```

> Las claves que empiezan por `pk_test_` / `sk_test_` son de **desarrollo**.
> Para el servidor de internet crearemos claves de **producción** en la
> [sección 3.11](#311-configurar-clerk-para-producción). No las mezcles.

## 2.2. Cloudflare R2 — dónde se guardan las fotos

Las fotos no se guardan en la base de datos (sería lentísimo), sino en un
"almacén de archivos". Usaremos Cloudflare R2 porque tiene 10 GB gratis y no
cobra por descargas.

1. Crea una cuenta en [cloudflare.com](https://dash.cloudflare.com/sign-up).
2. En el menú de la izquierda busca **R2 Object Storage**. Te pedirá añadir una
   tarjeta aunque no vayas a pagar nada dentro del plan gratuito.
3. Pulsa **Create bucket**. Un *bucket* es como una carpeta gigante en la nube.
4. Nómbralo `lalloreria-fotos`. Ubicación: **Automatic** o Europa.
5. Una vez creado, apunta el **nombre del bucket**.
6. Vuelve a la pantalla principal de R2 y busca **API** / **Manage R2 API
   Tokens** (arriba a la derecha, o en el menú lateral de R2).
7. Verás **dos** apartados. Elige el primero, **Account API Tokens** → botón
   **Create Account API token**.

   > **¿Por qué ese y no el otro?** El *User API Token* va atado a tu usuario
   > personal y deja de funcionar si sales de la organización de Cloudflare. El
   > *Account API Token* pertenece a la cuenta y sigue vivo pase lo que pase con
   > tu usuario. Como estas claves las va a usar el servidor durante años, quieres
   > el de cuenta. La propia pantalla lo marca como *(recommended)*.
   >
   > Si estás tú solo en tu cuenta de Cloudflare los dos funcionan igual hoy,
   > pero coge el de cuenta de todas formas: no cuesta nada y te evita que un día
   > dejen de subirse las fotos sin motivo aparente.

8. Rellena el formulario:
   - **Token name**: `lalloreria-fotos` (es solo para que lo reconozcas tú).
   - **Permissions**: **Object Read & Write**. *No* elijas ninguna de las
     opciones que empiezan por *Admin*: la app solo necesita leer y escribir
     archivos, no crear ni borrar buckets. Si alguien te robara la clave, con
     *Object* el daño es mucho menor.
   - **Specify bucket(s)**: elige aplicarlo **solo al bucket**
     `lalloreria-fotos`. Misma idea — no le des acceso a cosas que no necesita.
   - **TTL** (caducidad): déjalo en **Forever**. Si pones una fecha, el día que
     caduque las fotos dejarán de subirse.
   - Lo demás (filtrado por IP, etc.) déjalo como viene.
9. Pulsa **Create Account API token**.
10. **Copia ahora estas tres cosas** (la pantalla no se vuelve a ver — si la
    cierras tendrás que crear otro token):
    - *Access Key ID*
    - *Secret Access Key*
    - El **endpoint** — está más abajo, en el apartado de uso con clientes
      compatibles con S3, y tiene esta pinta:
      `https://abc123def456.r2.cloudflarestorage.com`

    > Verás también un **Token value** larguísimo. Ese **no** lo usa esta app
    > (es para la API propia de Cloudflare, no para S3). Puedes ignorarlo.

### Permitir que el navegador suba fotos (CORS)

Este paso es fácil de olvidar y sin él **las fotos no se suben**. El navegador se
niega a mandar un archivo a otro dominio salvo que ese dominio dé permiso
explícito. Ese permiso se llama **CORS**.

En tu bucket → pestaña **Settings** → busca **CORS Policy** → **Add CORS
policy**, y pega esto (cambiando el dominio por el tuyo):

```json
[
  {
    "AllowedOrigins": [
      "https://lalloreria.com",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```

Apunta los datos para más tarde:

```env
S3_BUCKET=lalloreria-fotos
S3_REGION=auto
S3_ENDPOINT=https://abc123.r2.cloudflarestorage.com
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
```

> Si no configuras esto, la app funciona igual pero **al subir una foto dará
> error**. Todo lo demás va bien.

## 2.3. Resend — correos de invitación (opcional)

Sirve para que, cuando invites a alguien que **todavía no tiene cuenta**, le
llegue un email. Si no lo configuras, la invitación se crea igual pero esa
persona no se entera por ningún lado.

1. Crea una cuenta en [resend.com](https://resend.com).
2. Ve a **API Keys** → **Create API Key**. Cópiala (empieza por `re_`).
3. Para poder enviar desde tu propio dominio, ve a **Domains** → **Add Domain**,
   escribe `lalloreria.com` y Resend te dará unos registros DNS que hay que meter
   donde tengas el dominio (ver [sección 3.3](#33-apuntar-tu-dominio-al-servidor)).
4. Mientras verificas el dominio puedes usar el remitente de pruebas
   `onboarding@resend.dev`, que solo puede escribirte **a ti mismo**.

```env
RESEND_API_KEY=re_...
EMAIL_FROM=La Llorería <hola@lalloreria.com>
APP_BASE_URL=https://lalloreria.com
```

## 2.4. Anthropic — poemas con IA (opcional)

El Calm Corner genera un poema al estilo de García Lorca después de cada lloro.
**Si no configuras esto, sigue funcionando**: usa un repertorio de poemas
propios que ya viene incluido. Solo se pierde que sea único cada vez.

1. Crea una cuenta en [console.anthropic.com](https://console.anthropic.com).
2. Añade saldo (unos pocos euros dan para miles de poemas).
3. **API Keys** → **Create Key**. Cópiala.

```env
AI_INTEGRATIONS_ANTHROPIC_BASE_URL=https://api.anthropic.com
AI_INTEGRATIONS_ANTHROPIC_API_KEY=sk-ant-...
```

## 2.5. VAPID — notificaciones al móvil (opcional)

Para que llegue un aviso al móvil aunque la app esté cerrada. No hay que
registrarse en ningún sitio: las claves las generas tú.

En tu terminal, dentro de la carpeta del proyecto:

```bash
npx web-push generate-vapid-keys
```

Te escupirá dos claves larguísimas. Cópialas:

```env
VAPID_PUBLIC_KEY=BN...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:tucorreo@ejemplo.com
```

> ⚠️ **Genera estas claves UNA sola vez.** Si las cambias, todos los móviles ya
> suscritos dejan de recibir avisos y hay que volver a activarlas a mano.

---

# Parte 3 — Desplegarlo en IONOS (internet)

Esta es la parte larga. Al acabarla, cualquiera podrá entrar en
`https://lalloreria.com` desde su móvil.

**Tiempo estimado:** entre 1 y 2 horas la primera vez.

## 3.1. Contratar el VPS

1. Entra en [ionos.es](https://www.ionos.es) → **Servidores** → **VPS**.
2. Elige un plan con **mínimo 2 GB de RAM** (por ejemplo el VPS Linux M o XL).
3. Cuando te pregunte el **sistema operativo**, elige:
   **Ubuntu 24.04** (o la versión LTS más reciente).
   - *Ubuntu* es un sistema operativo, como Windows o macOS, pero para
     servidores. *LTS* significa que tendrá actualizaciones de seguridad durante
     años.
   - ⚠️ **No elijas** ninguna opción que ponga "Plesk" o "cPanel": son paneles de
     control que complican esto.
4. Termina la compra.

En unos minutos recibirás un correo (o lo verás en el panel de IONOS) con:
- La **dirección IP** de tu servidor: `85.215.XX.XX`
- El **usuario**: `root`
- La **contraseña inicial**

Anótalos.

## 3.2. Contratar el dominio

Si aún no tienes uno, cómpralo en IONOS (**Dominios** → busca el que quieras) o
donde prefieras. Cuesta unos 10-15 €/año.

## 3.3. Apuntar tu dominio al servidor

Hay que decirle al dominio a qué IP tiene que llevar.

1. En el panel de IONOS, ve a **Dominios y SSL** → tu dominio → **DNS**.
2. Busca o crea un registro de **tipo A**:

| Campo | Valor |
|---|---|
| Tipo | `A` |
| Nombre (o Host) | `@` (significa "el dominio a secas") |
| Valor (o Apunta a) | La IP de tu servidor: `85.215.XX.XX` |
| TTL | 3600 (o lo que venga) |

3. Añade otro para el `www`:

| Campo | Valor |
|---|---|
| Tipo | `A` |
| Nombre | `www` |
| Valor | La misma IP |

4. **Mira si hay registros `AAAA`** con el mismo nombre (`@` o `www`). Un `AAAA`
   es lo mismo que un `A` pero con una dirección IPv6 (las largas con `:`, tipo
   `2001:8d8:...`). **Si hay alguno que no sea la IPv6 de tu servidor,
   bórralo.** Ver el aviso de abajo.
5. Guarda.

> ### ⚠️ Los registros AAAA sobrantes rompen el HTTPS
>
> Si tu dominio tiene un `AAAA` apuntando a otro sitio (IONOS suele dejar uno
> puesto por defecto, hacia sus páginas de aparcamiento), **Let's Encrypt
> intentará el IPv6 antes que el IPv4** y llegará al servidor equivocado. El
> paso 3.14 fallará con un mensaje de este estilo:
>
> ```
> Type:   unauthorized
> Detail: 2001:8d8:...: Invalid response from
>         http://tudominio.es/.well-known/acme-challenge/…: 204
> ```
>
> Fíjate en que la dirección que sale es IPv6 y en que el código (`204`, `403`,
> una página de "dominio aparcado"…) no es lo que devolvería tu nginx.
>
> Tienes dos salidas:
> - **Borrar el registro `AAAA`** en el panel de DNS. Es lo más simple y no
>   pierdes nada: con solo IPv4 la web funciona para todo el mundo.
> - **O apuntarlo a la IPv6 de tu servidor** (`curl -6 -s https://ifconfig.me`
>   te la dice; si ese comando falla, tu servidor no tiene IPv6 y entonces solo
>   te vale borrarlo). La configuración de nginx del paso 3.13 ya escucha por
>   IPv6, así que funcionará.

> ### Si usas un subdominio en vez de un dominio entero
>
> Perfectamente válido — por ejemplo `lloreria.midominio.es` en lugar de
> comprar `lalloreria.com`. Solo cambian dos cosas:
>
> - En el registro `A`, el **Nombre** es `lloreria` (el trocito de delante), no
>   `@`.
> - **Sáltate el punto 3 entero — el registro `www` NO lo añadas.** Es el error
>   más fácil de cometer aquí. Si pones `www` a secas, estás apuntando
>   `www.midominio.es` (¡el www de tu dominio principal!) a este servidor, y te
>   cargas la web que tuvieras ahí. Y `www.lloreria.midominio.es` tampoco sirve
>   de nada: nadie lo escribe y necesitaría su propio registro.
> - En el paso 3.14, un solo `-d`:
>   ```bash
>   sudo certbot --nginx -d lloreria.midominio.es
>   ```
> - En `server_name` del paso 3.13, solo ese nombre.

> **Esto tarda.** Los cambios de DNS pueden tardar entre 5 minutos y 2 horas en
> extenderse por todo internet. Para comprobar a dónde apunta ahora mismo:
> ```bash
> getent ahosts lalloreria.com
> ```
> Te enseña **todas** las direcciones, IPv4 y IPv6. Todas tienen que ser las de
> tu servidor: si aparece alguna que no reconoces, te falta borrar un registro.

## 3.4. Conectarte al servidor por primera vez

Abre tu terminal (la de **tu** ordenador) y escribe, cambiando la IP por la tuya:

```bash
ssh root@85.215.XX.XX
```

- Te avisará de que no conoce este servidor y si confías: escribe `yes` y Enter.
- Te pedirá la contraseña: pégala (recuerda: **no se ve nada al escribir**).
- Puede obligarte a cambiar la contraseña. Elige una larga y guárdala en tu
  gestor de contraseñas.

Cuando veas algo como `root@ubuntu:~#`, **ya estás dentro del servidor**. Todo lo
que escribas ahora se ejecuta allí, no en tu ordenador.

### Poner el servidor al día y crear un usuario

Trabajar siempre como `root` (el superusuario) es peligroso: cualquier error se
lleva el sistema por delante. Vamos a crear un usuario normal.

```bash
apt update && apt upgrade -y
```

(`apt` es la tienda de programas de Ubuntu. Esto actualiza todo. Tarda unos
minutos. Si sale una pantalla azul preguntando por servicios a reiniciar, pulsa
Tab hasta `<Ok>` y Enter.)

```bash
adduser lloreria
```

Te pedirá una contraseña (elige una buena y apúntala) y luego unos datos
opcionales: puedes dejarlos vacíos pulsando Enter, y confirmar con `Y`.

```bash
usermod -aG sudo lloreria
```

Esto le da permiso para hacer tareas de administrador escribiendo `sudo` delante.

### Cerrar la puerta a los ladrones (cortafuegos)

Internet está lleno de robots que prueban contraseñas todo el día. Vamos a dejar
abiertas solo tres puertas:

```bash
ufw allow OpenSSH
ufw allow 80
ufw allow 443
ufw --force enable
```

- Puerto **22** (OpenSSH): para poder conectarte tú
- Puerto **80**: web sin cifrar (HTTP)
- Puerto **443**: web cifrada (HTTPS)

Ahora sal y vuelve a entrar, pero con el usuario nuevo:

```bash
exit
```

```bash
ssh lloreria@85.215.XX.XX
```

## 3.5. Instalar lo necesario en el servidor

### Memoria de emergencia (swap) — solo si tienes 1 GB de RAM

Sáltate esto si tu VPS tiene 2 GB o más.

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Esto usa parte del disco como memoria RAM de reserva. Es más lento, pero evita
que la compilación falle por falta de memoria.

### Node.js

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
```

Comprueba:

```bash
node --version
```

Debe salir `v22.x.x`.

### pnpm, Git, nginx y PostgreSQL

```bash
sudo npm install -g pnpm
sudo apt install -y git nginx postgresql postgresql-contrib
```

## 3.6. Crear la base de datos en el servidor

PostgreSQL ya está instalado pero vacío. Vamos a crear la base de datos y su
usuario.

Primero **inventa una contraseña** para la base de datos: larga, con letras y
números, **sin comillas ni acentos ni `$`**. Apúntala, la necesitas en el paso
siguiente.

Ahora pega estos cuatro comandos **uno a uno** (espera a que cada uno termine
antes de pegar el siguiente), cambiando `TU_CONTRASEÑA` por la que acabas de
inventar:

```bash
sudo -u postgres psql -c "CREATE DATABASE llorolog;"
```

```bash
sudo -u postgres psql -c "CREATE USER llorouser WITH ENCRYPTED PASSWORD 'TU_CONTRASEÑA';"
```

```bash
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE llorolog TO llorouser;"
```

```bash
sudo -u postgres psql -d llorolog -c "GRANT ALL ON SCHEMA public TO llorouser;"
```

Cada uno debería responder con algo corto: `CREATE DATABASE`, `CREATE ROLE`,
`GRANT`, `GRANT`.

> **¿Por qué cuatro comandos sueltos y no entrar en PostgreSQL?** Se puede entrar
> con `sudo -u postgres psql` y escribirlos dentro, pero así no hay que salir
> luego (`\q`) ni preocuparse de si el terminal pega bien los saltos de línea.
> Menos cosas que puedan salir mal.

> **¿Y para qué es el cuarto?** Los tres primeros dan permiso sobre la *base de
> datos*; el cuarto lo da sobre el `public` de dentro, que es donde van de verdad
> las tablas. Desde PostgreSQL 15 hacen falta los dos: sin el cuarto, `db:push`
> falla más adelante con un error de *permission denied for schema public*. El
> `-d llorolog` significa "haz esto dentro de la base llorolog".

## 3.7. Descargar el código en el servidor

```bash
cd ~
git clone https://github.com/muya03/LaLLoreria.git
cd LaLLoreria
pnpm install
```

(Si el repo es privado, te pedirá usuario y el *token* de GitHub que creaste en
la [sección 1.2](#12-descargar-el-código-de-github).)

## 3.8. Crear el archivo de ajustes en el servidor

```bash
nano .env
```

`nano` es un editor de texto dentro de la terminal. Pega esto y **cambia todos
los valores** por los tuyos:

```env
# ── Base de datos (la que creaste en el paso 3.6) ──
DATABASE_URL=postgresql://llorouser:TU_CONTRASEÑA_DE_LA_BD@localhost:5432/llorolog

# ── Servidor ──
PORT=8080
NODE_ENV=production
APP_BASE_URL=https://lalloreria.com

# ── Clerk (claves de PRODUCCIÓN, ver paso 3.11) ──
CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...

# ── Fotos (Cloudflare R2, paso 2.2) ──
S3_BUCKET=lalloreria-fotos
S3_REGION=auto
S3_ENDPOINT=https://abc123.r2.cloudflarestorage.com
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...

# ── Correo (opcional, paso 2.3) ──
RESEND_API_KEY=re_...
EMAIL_FROM=La Llorería <hola@lalloreria.com>

# ── Notificaciones push (opcional, paso 2.5) ──
VAPID_PUBLIC_KEY=BN...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:tucorreo@ejemplo.com

# ── Poemas con IA (opcional, paso 2.4) ──
AI_INTEGRATIONS_ANTHROPIC_BASE_URL=https://api.anthropic.com
AI_INTEGRATIONS_ANTHROPIC_API_KEY=sk-ant-...
```

**Para guardar en nano:** `Ctrl + O`, Enter, y luego `Ctrl + X` para salir.

Protege el archivo para que solo tú puedas leerlo:

```bash
chmod 600 .env
```

## 3.9. Crear las tablas

```bash
cd ~/LaLLoreria
pnpm run db:push
```

El comando lee él solo el archivo `.env` que acabas de crear, así que no hace
falta hacer nada más.

## 3.10. Compilar la aplicación

### El backend (la cocina)

```bash
cd ~/LaLLoreria
pnpm --filter @workspace/api-server run build
```

### El frontend (el comedor)

⚠️ Aquí hay un detalle importante: **la clave pública de Clerk se incrusta
dentro de la web al compilar**. Por eso hay que pasársela en este momento y no
después.

```bash
cd ~/LaLLoreria
VITE_CLERK_PUBLISHABLE_KEY="pk_live_TU_CLAVE_PUBLICA_DE_CLERK" \
VITE_CLERK_PROXY_URL="https://lalloreria.com/api/__clerk" \
PORT=24342 \
BASE_PATH=/ \
pnpm --filter @workspace/lloroapp run build
```

> **¿Qué es `VITE_CLERK_PROXY_URL`?** Clerk necesita hablar con sus servidores
> desde tu web. En vez de configurar registros DNS complicados, esta app puede
> hacer de intermediaria: las peticiones pasan por tu propio dominio. Esa
> dirección es la puerta que usa.
>
> **¿Y `PORT=24342`?** Es un requisito interno de la herramienta de compilación.
> El número da igual, pero tiene que estar puesto o la compilación falla.

Esto genera la web ya optimizada en `artifacts/lloroapp/dist/public`. Ahora la
copiamos a la carpeta desde donde nginx sirve los archivos:

```bash
sudo mkdir -p /var/www/lalloreria
sudo cp -r artifacts/lloroapp/dist/public/* /var/www/lalloreria/
sudo chown -R www-data:www-data /var/www/lalloreria
```

## 3.11. Configurar Clerk para producción

Las claves `pk_test_` solo funcionan en local. Para internet hacen falta claves
de producción.

1. En [dashboard.clerk.com](https://dashboard.clerk.com), arriba a la izquierda
   verás un selector que pone **Development**. Cámbialo a **Production**
   (o pulsa *Create production instance*).
2. Te pedirá tu dominio: escribe `lalloreria.com`.

### ⚠️ Configurar el proxy (el paso que más se olvida)

Clerk necesita que el navegador hable con sus servidores. Hay **dos** formas, y
esta app usa la segunda:

- **Con registros CNAME**: creas varios subdominios (`clerk.lalloreria.com`…)
  apuntando a Clerk.
- **Con un proxy** ← *la que usa esta app*. Las peticiones pasan por tu propio
  dominio (`/api/__clerk`) y el backend las reenvía. No hace falta ningún CNAME.

Como la app ya trae el proxy montado, **hay que decírselo a Clerk**:

3. En el dashboard de Clerk, ve a **Configure** → **Domains** y busca el ajuste
   del *Frontend API*. Elige la opción de **proxy** y pon exactamente:

   ```
   https://lalloreria.com/api/__clerk
   ```

   **Sin barra al final** y con `/api/__clerk` tal cual (dos guiones bajos antes
   de `clerk`).

> **Esto tiene que coincidir en tres sitios**, o Clerk devolverá error `400` y
> nadie podrá entrar:
>
> | Dónde | Valor |
> |---|---|
> | El dashboard de Clerk (paso de arriba) | `https://lalloreria.com/api/__clerk` |
> | `VITE_CLERK_PROXY_URL` al compilar ([paso 3.10](#310-compilar-la-aplicación)) | lo mismo |
> | El código (`CLERK_PROXY_PATH`) | `/api/__clerk` — fijo, no se toca |

### Las claves

4. Ve a **API Keys** y copia las nuevas claves, que ahora empiezan por `pk_live_`
   y `sk_live_`.
5. Pon esas claves en el `.env` del servidor y **vuelve a compilar el frontend**
   con la nueva `VITE_CLERK_PUBLISHABLE_KEY` (paso 3.10).

### Si quieres que se pueda entrar con Google

En producción Clerk **no** te presta sus credenciales de Google: tienes que
poner las tuyas o el botón no funcionará. Verás un aviso de *Setup required*.

**Lo más fácil es desactivarlo**: en Clerk → **SSO connections** → **Google
OAuth** → abajo del todo, **Disable**. Con el acceso por correo basta, y puedes
volver a activarlo cuando quieras.

Si lo quieres de verdad, son unos 10 minutos:

1. En [console.cloud.google.com](https://console.cloud.google.com), crea un
   proyecto.
2. **APIs y servicios** → **Pantalla de consentimiento de OAuth** → tipo
   **Externo**. Rellena nombre y correo de contacto.
3. **Credenciales** → **Crear credenciales** → **ID de cliente de OAuth** → tipo
   **Aplicación web**.
4. En **URIs de redirección autorizados**, pega el valor que te enseña la
   pantalla de Clerk en *Authorized Redirect URI*.
5. Copia el **Client ID** y el **Client Secret** de Google a los dos campos de
   esa misma pantalla de Clerk.

> ⚠️ **Configura el proxy antes de copiar la URI de redirección.** Esa URI se
> construye a partir de la dirección del proxy: si el proxy está mal, la URI
> también, y Google rechazará el acceso. Tiene que acabar en
> `/api/__clerk/v1/oauth_callback`. Si ves otra cosa (por ejemplo
> `/clerk//v1/oauth_callback`, con barra doble), es que el proxy está mal puesto
> — vuelve al paso 3.

## 3.12. Hacer que el backend esté siempre encendido (systemd)

Si arrancas el backend a mano, se apaga al cerrar la terminal. Vamos a
convertirlo en un servicio del sistema.

```bash
sudo nano /etc/systemd/system/lalloreria.service
```

Pega esto tal cual:

```ini
[Unit]
Description=La Lloreria API
After=network.target postgresql.service

[Service]
Type=simple
User=lloreria
WorkingDirectory=/home/lloreria/LaLLoreria
EnvironmentFile=/home/lloreria/LaLLoreria/.env
ExecStart=/usr/bin/node --enable-source-maps /home/lloreria/LaLLoreria/artifacts/api-server/dist/index.mjs
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

Guarda (`Ctrl+O`, Enter, `Ctrl+X`) y actívalo:

```bash
sudo systemctl daemon-reload
sudo systemctl enable lalloreria
sudo systemctl start lalloreria
```

- `enable` → "arráncalo solo cada vez que se encienda el servidor"
- `start` → "arráncalo ahora"

Comprueba que va:

```bash
sudo systemctl status lalloreria
```

Busca la palabra **`active (running)`** en verde. Para salir de esa pantalla
pulsa `q`.

Si pone `failed`, mira qué ha pasado:

```bash
sudo journalctl -u lalloreria -n 50 --no-pager
```

## 3.13. Configurar nginx (el portero)

```bash
sudo nano /etc/nginx/sites-available/lalloreria
```

Pega esto, **cambiando `lalloreria.com` por tu dominio** (aparece dos veces):

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name lalloreria.com www.lalloreria.com;

    # Permitir fotos de hasta 20 MB
    client_max_body_size 20M;

    # Todo lo que empieza por /api va al backend (la cocina)
    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_read_timeout 120s;

        # Al volver de Google/Apple, Clerk responde con cabeceras muy grandes
        # (cookies de sesión + una Location larguísima con los datos de Google).
        # Con los tamaños por defecto de nginx (4-8 KB) no caben y da 502.
        proxy_buffer_size 32k;
        proxy_buffers 8 32k;
        proxy_busy_buffers_size 64k;
    }

    # Todo lo demás son archivos de la web (el comedor)
    root /var/www/lalloreria;
    index index.html;

    # El service worker no debe cachearse nunca
    location = /sw.js {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        try_files $uri =404;
    }

    # Los archivos con nombre único sí se cachean un año
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # Cualquier otra ruta la resuelve la propia web
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

> **¿Por qué `try_files ... /index.html`?** La Llorería es lo que se llama una
> *SPA*: una sola página que cambia sola por dentro. Si alguien entra
> directamente en `lalloreria.com/perfil`, en el servidor no existe ningún
> archivo llamado "perfil". Esta línea le dice a nginx: "si no encuentras el
> archivo, sirve la web principal y que ella se encargue".

Activa la configuración:

```bash
sudo ln -s /etc/nginx/sites-available/lalloreria /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
```

`nginx -t` comprueba que no hay errores. Debe decir `syntax is ok` y `test is
successful`. Si dice otra cosa, revisa que pegaste bien el bloque.

```bash
sudo systemctl reload nginx
```

**Prueba ahora:** entra en `http://lalloreria.com` (con `http`, sin la ese).
Deberías ver La Llorería. Todavía sin candado — eso es lo siguiente.

## 3.14. Activar el candado HTTPS

⚠️ **Este paso no es opcional.** Sin HTTPS, Clerk no deja iniciar sesión y las
notificaciones push no funcionan.

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d lalloreria.com -d www.lalloreria.com
```

Te preguntará:
- **Tu email** → para avisarte si el certificado va a caducar
- **Aceptar los términos** → `Y`
- **Recibir correos comerciales** → `N` si no quieres
- **Redirigir HTTP a HTTPS** → elige la opción **2 (Redirect)**, así todo el
  mundo acaba en la versión segura

Certbot modifica el archivo de nginx solo. Al acabar, entra en
**`https://lalloreria.com`** y verás el candado. 🔒

El certificado se renueva solo cada 90 días. Puedes comprobar que la renovación
automática funciona con:

```bash
sudo certbot renew --dry-run
```

## 3.15. Últimos retoques y comprobación final

### Rellenar los mililitros de lloros antiguos

Si vienes de una versión anterior de la app y ya tenías lloros guardados:

```bash
cd ~/LaLLoreria
pnpm --filter @workspace/scripts run backfill:tear-ml
```

### Lista de comprobación

Entra en `https://lalloreria.com` desde el móvil y comprueba una a una:

- [ ] La web carga y se ve bien
- [ ] Puedo **registrarme** con mi correo
- [ ] Al entrar aparece el panel principal
- [ ] Puedo **registrar un lloro**
- [ ] Después del lloro sale el **Calm Corner** con un poema
- [ ] Puedo **subir una foto** a un lloro *(si falla → revisa el CORS del paso 2.2)*
- [ ] Aparecen las **estadísticas** y el mapa
- [ ] En **Perfil** veo mi nivel, mis gotas e insignias
- [ ] En **Perfil → Notificaciones en el móvil** puedo activarlas y el botón
      "Probar" me hace llegar un aviso
- [ ] Puedo crear un **grupo** e invitar a alguien

Si algo falla, ve a la [Parte 6](#parte-6--si-algo-va-mal).

### Instalar la app en el móvil

La Llorería es una **PWA**: se puede instalar como una app normal sin pasar por
las tiendas.

- **iPhone:** abre `https://lalloreria.com` **en Safari** (no vale Chrome) →
  botón de compartir (el cuadrado con la flecha) → *Añadir a pantalla de inicio*.
- **Android:** abre en Chrome → menú de tres puntos → *Instalar aplicación*.

> ⚠️ **En iPhone las notificaciones push SOLO funcionan si la app está instalada
> así.** Es una limitación de Apple, no un fallo de la app.

---

# Parte 4 — Actualizar la app cuando cambies algo

Cada vez que haya código nuevo en GitHub y quieras subirlo al servidor:

```bash
ssh lloreria@85.215.XX.XX
cd ~/LaLLoreria

# 1. Traer el código nuevo
git pull origin main

# 2. Instalar dependencias nuevas (si las hay)
pnpm install

# 3. Actualizar la base de datos (si hay tablas nuevas)
pnpm run db:push

# 4. Recompilar el backend
pnpm --filter @workspace/api-server run build

# 5. Recompilar el frontend
VITE_CLERK_PUBLISHABLE_KEY="pk_live_TU_CLAVE" \
VITE_CLERK_PROXY_URL="https://lalloreria.com/api/__clerk" \
PORT=24342 BASE_PATH=/ \
pnpm --filter @workspace/lloroapp run build

# 6. Publicar la web nueva
sudo rm -rf /var/www/lalloreria/*
sudo cp -r artifacts/lloroapp/dist/public/* /var/www/lalloreria/
sudo chown -R www-data:www-data /var/www/lalloreria

# 7. Reiniciar el backend
sudo systemctl restart lalloreria
sudo systemctl status lalloreria
```

### Automatizarlo en un solo comando

Para no repetir todo eso cada vez, créate un script:

```bash
nano ~/actualizar.sh
```

Pega esto (cambia la clave de Clerk y el dominio):

```bash
#!/usr/bin/env bash
set -euo pipefail

cd ~/LaLLoreria
echo "▶ Trayendo código nuevo…"
git pull origin main

echo "▶ Instalando dependencias…"
pnpm install

echo "▶ Actualizando base de datos…"
pnpm run db:push

echo "▶ Compilando backend…"
pnpm --filter @workspace/api-server run build

echo "▶ Compilando frontend…"
VITE_CLERK_PUBLISHABLE_KEY="pk_live_TU_CLAVE" \
VITE_CLERK_PROXY_URL="https://lalloreria.com/api/__clerk" \
PORT=24342 BASE_PATH=/ \
pnpm --filter @workspace/lloroapp run build

echo "▶ Publicando web…"
sudo rm -rf /var/www/lalloreria/*
sudo cp -r artifacts/lloroapp/dist/public/* /var/www/lalloreria/
sudo chown -R www-data:www-data /var/www/lalloreria

echo "▶ Reiniciando backend…"
sudo systemctl restart lalloreria
sleep 2
sudo systemctl is-active lalloreria && echo "✅ Listo: https://lalloreria.com"
```

Dale permiso de ejecución:

```bash
chmod +x ~/actualizar.sh
```

A partir de ahora, actualizar es solo:

```bash
~/actualizar.sh
```

---

# Parte 5 — Copias de seguridad

**Haz esto.** Un servidor puede fallar, y con él se van todos los lloros de tus
amigos.

## 5.1. Copia manual de la base de datos

```bash
cd ~
set -a; source ~/LaLLoreria/.env; set +a
pg_dump "$DATABASE_URL" > respaldo-$(date +%Y-%m-%d).sql
```

Esto crea un archivo con **toda** la base de datos.

Para bajártelo a tu ordenador, desde **tu** terminal (no la del servidor):

```bash
scp lloreria@85.215.XX.XX:~/respaldo-*.sql ~/Downloads/
```

## 5.2. Copia automática cada noche

```bash
mkdir -p ~/respaldos
nano ~/respaldo.sh
```

Pega:

```bash
#!/usr/bin/env bash
set -euo pipefail
set -a; source /home/lloreria/LaLLoreria/.env; set +a
pg_dump "$DATABASE_URL" > "/home/lloreria/respaldos/lloreria-$(date +%Y-%m-%d).sql"
# Borrar los de más de 30 días
find /home/lloreria/respaldos -name "*.sql" -mtime +30 -delete
```

```bash
chmod +x ~/respaldo.sh
crontab -e
```

(Si pregunta qué editor, elige `nano` — la opción 1.) Añade esta línea al final:

```
0 4 * * * /home/lloreria/respaldo.sh
```

Significa: "todos los días a las 4:00 de la madrugada, ejecuta el respaldo".

> 💡 Las copias en el mismo servidor no valen si el servidor arde. Bájatelas de
> vez en cuando con `scp`, o mira la opción de *snapshots* del panel de IONOS.

## 5.3. Restaurar una copia

```bash
set -a; source ~/LaLLoreria/.env; set +a
psql "$DATABASE_URL" < ~/respaldos/lloreria-2026-07-25.sql
```

---

# Parte 6 — Si algo va mal

## Cómo mirar qué está pasando

Estos tres comandos resuelven el 90 % de los problemas:

```bash
# ¿Está encendido el backend?
sudo systemctl status lalloreria

# ¿Qué ha dicho el backend últimamente?
sudo journalctl -u lalloreria -n 100 --no-pager

# ¿Qué ha dicho nginx?
sudo tail -50 /var/log/nginx/error.log
```

## Problemas concretos

### La web no carga (error de conexión o "no se puede acceder")

1. ¿Apunta bien el dominio? → `ping lalloreria.com` debe dar tu IP.
2. ¿Está nginx encendido? → `sudo systemctl status nginx`
3. ¿Está abierto el cortafuegos? → `sudo ufw status` debe listar 80 y 443.

### Sale "502 Bad Gateway"

Significa: nginx funciona, pero **la cocina está apagada**. El backend se ha
caído.

```bash
sudo systemctl status lalloreria
sudo journalctl -u lalloreria -n 50 --no-pager
```

Causas típicas:
- Falta un dato en el `.env` (mira el mensaje de error)
- La contraseña de la base de datos está mal
- No compilaste el backend (`pnpm --filter @workspace/api-server run build`)

### La web carga pero no puedo entrar / el login da error

Casi siempre es Clerk:

1. ¿Estás usando claves `pk_live_` / `sk_live_` (no `pk_test_`)?
2. ¿Recompilaste el frontend **después** de cambiar la clave? La clave se
   incrusta al compilar; cambiarla en el `.env` no basta.
3. ¿Está el dominio verificado en el panel de Clerk?
4. ¿Tienes HTTPS funcionando? Clerk exige el candado.

### Las fotos no se suben

Casi siempre es el **CORS** del bucket ([paso 2.2](#permitir-que-el-navegador-suba-fotos-cors)).
Comprueba que el dominio de la lista `AllowedOrigins` es exactamente el tuyo,
**con `https://` y sin barra al final**.

Otras causas: las claves de R2 mal copiadas, o el bucket con otro nombre.

### Las notificaciones push no llegan

1. ¿Están las variables `VAPID_*` en el `.env` y reiniciaste el backend?
2. ¿Activaste las notificaciones en **Perfil → Notificaciones en el móvil**?
3. ¿Diste permiso cuando el navegador lo pidió? Si lo bloqueaste, hay que
   desbloquearlo en los ajustes del navegador.
4. **En iPhone**: ¿instalaste la app en la pantalla de inicio? Sin eso no
   funcionan.

### Los correos de invitación no llegan

1. ¿Está `RESEND_API_KEY` en el `.env`?
2. ¿Verificaste el dominio en Resend? Sin verificar, solo puedes escribirte a ti.
3. Mira la carpeta de spam.
4. Busca la pista en los registros: `sudo journalctl -u lalloreria | grep -i email`

### "Se quedó sin memoria" al compilar

Tu VPS va justo de RAM. Añade swap
([sección 3.5](#35-instalar-lo-necesario-en-el-servidor)) o compila el frontend
en tu ordenador y súbelo ya compilado:

```bash
# En TU ordenador
VITE_CLERK_PUBLISHABLE_KEY="pk_live_..." VITE_CLERK_PROXY_URL="https://lalloreria.com/api/__clerk" \
PORT=24342 BASE_PATH=/ pnpm --filter @workspace/lloroapp run build

scp -r artifacts/lloroapp/dist/public/* lloreria@85.215.XX.XX:/tmp/web/

# En el SERVIDOR
sudo rm -rf /var/www/lalloreria/*
sudo cp -r /tmp/web/* /var/www/lalloreria/
sudo chown -R www-data:www-data /var/www/lalloreria
```

### `502 Bad Gateway` al volver de Google (pero el correo funciona)

Míralo en el registro de nginx:

```bash
sudo tail -30 /var/log/nginx/error.log
```

Si ves `upstream sent too big header while reading response header from
upstream` en una petición a `/api/__clerk/v1/oauth_callback`, es esto.

Al volver de Google, Clerk responde con cabeceras muy grandes: las cookies de
sesión más una `Location` larguísima que arrastra todos los parámetros que
devuelve Google. nginx reserva por defecto 4-8 KB para las cabeceras de
respuesta del backend; no caben, y corta con un 502. Por eso el acceso con
correo sí funciona: sus cabeceras son pequeñas.

Añade esto dentro del bloque `location /api/ {` de
`/etc/nginx/sites-available/lalloreria`:

```nginx
proxy_buffer_size 32k;
proxy_buffers 8 32k;
proxy_busy_buffers_size 64k;
```

Y recarga:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

> Si tu copia del proyecto es anterior a esto, la configuración del
> [paso 3.13](#313-configurar-nginx-el-portero) ya lleva estas líneas: cópiala de
> nuevo entera y te ahorras buscarlas.

### Google: "Acceso bloqueado" / `Error 400: redirect_uri_mismatch`

Google dice que la dirección de retorno que le mandó Clerk **no está en la lista
que tienes registrada**. Es una comparación de textos: coinciden letra por letra
o falla.

1. En la propia pantalla del error, pulsa **"detalles del error"**. Aparece una
   línea `redirect_uri=https://…`: ese es el valor exacto que Google ha recibido.
2. **Compruébalo antes de copiarlo.** Tiene que acabar en
   `/api/__clerk/v1/oauth_callback`. Si acaba en otra cosa (por ejemplo
   `/clerk//v1/oauth_callback`), el fallo no está en Google sino en el proxy de
   Clerk: arréglalo primero en el
   [paso 3.11](#311-configurar-clerk-para-producción). Si registras la dirección
   mala en Google, dejará de quejarse pero la vuelta caerá en una ruta que tu
   servidor no atiende.
3. Con la buena, ve a [console.cloud.google.com](https://console.cloud.google.com)
   → **APIs y servicios** → **Credenciales** → tu **ID de cliente de OAuth** →
   **URIs de redirección autorizados** → **Añadir URI** → pégala → **Guardar**.

Fallos típicos:

- Pegarla en **"Orígenes autorizados de JavaScript"** en lugar de en **"URIs de
  redirección autorizados"**. Son dos cajas distintas de la misma página.
- Una barra `/` de más al final.
- `http://` en vez de `https://`.
- Rellenar el campo y no pulsar **Guardar**.

> **Y después, espera.** Google avisa de que sus cambios tardan **de 5 minutos a
> varias horas** en aplicarse. Si acabas de guardar y sigue fallando, no cambies
> nada más: espera 10 minutos y prueba en una ventana de incógnito.

Si se te hace largo, siempre puedes desactivar Google (Clerk → **SSO
connections** → **Google OAuth** → **Disable**) y quedarte con el acceso por
correo. Nada más de la app depende de esto.

### No se puede iniciar sesión / errores `400` en `/api/__clerk/…`

Míralo en los logs del backend:

```bash
sudo journalctl -u lalloreria -n 50 --no-pager
```

Si ves líneas con `"url":"/api/__clerk/v1/environment"` y `"statusCode":400`, la
dirección del proxy que tienes puesta en Clerk **no coincide** con la que manda
tu servidor. Clerk rechaza la petición y nadie puede entrar.

Repasa que las tres coincidan exactamente (ver
[paso 3.11](#311-configurar-clerk-para-producción)):

1. Clerk → **Configure** → **Domains** → proxy: `https://tudominio.es/api/__clerk`
2. `VITE_CLERK_PROXY_URL` con el que compilaste el frontend
3. `/api/__clerk` en el código (fijo)

Fallos típicos: una barra `/` de más al final, poner `/clerk` en vez de
`/api/__clerk`, o un solo guion bajo en lugar de dos.

> **Atajo para verlo:** en Clerk, entra en cualquier conexión SSO y mira
> *Authorized Redirect URI*. Tiene que acabar en `/api/__clerk/v1/oauth_callback`.
> Si acaba en otra cosa, ahí tienes el fallo.

Si tocas `VITE_CLERK_PROXY_URL`, hay que **recompilar el frontend** y volver a
copiarlo a `/var/www/` — ese valor se incrusta en la web al compilar, no se lee
al arrancar.

### La web da 404 (o sale otra web que no es la tuya)

Antes de tocar nada del servidor, **comprueba que estás llegando a él**. Este
comando salta la DNS y va directo a tu VPS:

```bash
curl -sI http://LA_IP_DE_TU_VPS/ -H "Host: tudominio.es"
```

**Si responde `200 OK`** → tu servidor está perfecto y el problema es la DNS de
tu ordenador: sigue teniendo apuntada la dirección antigua. Bórrale la memoria:

```bash
# En Mac
sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder

# En Linux
sudo resolvectl flush-caches
```

Cierra el navegador **del todo** (Chrome y Safari guardan su propia copia) y
vuelve a entrar. Si sigue igual, es que el cambio de DNS aún no ha llegado a tu
proveedor de internet: puede tardar hasta lo que diga el TTL del registro
(normalmente 1 hora). No hay nada que arreglar, solo esperar.

> **Truco para saber si es esto:** haz `ping tudominio.es` desde tu ordenador y
> desde el servidor (por SSH). Si **dan IPs distintas**, es caché: la del
> servidor es la buena. Y si la IP que ves desde tu ordenador no aparece en tu
> panel de DNS, es directamente un valor viejo.

**Si responde `404`** → entonces sí es el servidor. Mira dos cosas:

```bash
# ¿Están los archivos de la web donde nginx los busca?
ls -la /var/www/lalloreria/

# ¿Coincide server_name con el dominio por el que entras?
grep server_name /etc/nginx/sites-available/lalloreria
```

Si la carpeta está vacía, te faltó copiar el frontend compilado
([paso 3.10](#310-compilar-la-aplicación)). Si `server_name` tiene otro dominio,
córrígelo, `sudo nginx -t` y `sudo systemctl reload nginx`.

### Certbot: "Certbot failed to authenticate some domains"

Para darte el certificado, Let's Encrypt pone un archivo temporal en tu servidor
y luego intenta leerlo **desde internet**, entrando por tu dominio. Si no lo
encuentra, es que el dominio no lleva a tu servidor. Mira el `Detail:` del
error, que dice exactamente a qué dirección llegó:

**Si la dirección es larga y tiene `:` (IPv6, tipo `2001:8d8:…`)** — el caso más
frecuente. Te sobra un registro `AAAA` en el DNS: Let's Encrypt prueba el IPv6
antes que el IPv4 y acaba en otro servidor. Bórralo siguiendo el aviso del
[paso 3.3](#33-apuntar-tu-dominio-al-servidor) y vuelve a lanzar certbot.

**Si es una IPv4 que no es la tuya** — el registro `A` apunta a otro sitio, o el
cambio de DNS aún no se ha extendido. Comprueba con:

```bash
getent ahosts tudominio.es
curl -4 -s https://ifconfig.me; echo
```

Las direcciones tienen que coincidir. Si acabas de tocar el DNS, espera un rato
y reintenta.

**Si falla solo el `www.`** y estás usando un subdominio (`lloreria.tudominio.es`),
quítalo: repite el comando con un único `-d`, sin la variante `www`.

**Si la dirección sí es la tuya**, entonces algo tapa el puerto 80. Comprueba
que nginx está en marcha (`sudo systemctl status nginx`) y que el cortafuegos lo
deja pasar (`sudo ufw status` debe permitir *Nginx Full*).

> Puedes reintentar certbot las veces que haga falta, no se rompe nada. Eso sí,
> Let's Encrypt limita los **fallos** a 5 por hora para un mismo dominio: si te
> pasas, espera una hora antes de seguir probando.

### `invalid integer value "ON" for connection option "port"` en PostgreSQL

Te ha pasado por pegar dos líneas de golpe dentro de `psql`, siendo la primera
`\c llorolog`.

Los comandos que empiezan por `\` (como `\c` o `\q`) **no son SQL**: son órdenes
del propio `psql`, y se quedan con **todo lo que va detrás en la misma línea**
como si fueran opciones de conexión. Si el terminal pega las dos líneas juntas,
`psql` lee `\c llorolog GRANT ALL ON …` y entiende `llorolog`=base,
`GRANT`=usuario, `ALL`=servidor, `ON`=puerto. Como `ON` no es un número de
puerto, protesta.

No ha roto nada (`Previous connection kept` = "sigues donde estabas"). Sal con
`\q` y usa los comandos del [paso 3.6](#36-crear-la-base-de-datos-en-el-servidor),
que ya no usan `\c` precisamente por esto.

### "permission denied for schema public" al hacer `db:push`

Falta el cuarto comando del [paso 3.6](#36-crear-la-base-de-datos-en-el-servidor).
El usuario puede entrar en la base de datos pero no crear tablas dentro:

```bash
sudo -u postgres psql -d llorolog -c "GRANT ALL ON SCHEMA public TO llorouser;"
```

### "DATABASE_URL, ensure the database is provisioned" al hacer `db:push`

Significa que el comando no encuentra la dirección de la base de datos.

1. ¿Existe el archivo `.env` en la raíz del proyecto? Créalo con
   `cp .env.example .env`.
2. ¿Tiene dentro una línea `DATABASE_URL=...`?
3. ¿Está la base de datos encendida? En local: `docker compose up -d`.

> Si tu copia del proyecto es antigua, puede que `db:push` no lea el `.env` solo.
> Actualízala (`git pull origin main`) o cárgalo a mano antes del comando:
> ```bash
> set -a; source .env; set +a
> pnpm run db:push
> ```

### Aviso: "The pnpm field in package.json is no longer read by pnpm"

Sale con pnpm 11 en copias antiguas del proyecto. **Ya está corregido**: los
ajustes se movieron a `pnpm-workspace.yaml`, que es donde pnpm 11 los busca.
Actualiza con `git pull origin main` y el aviso desaparece.

Si lo ves y no puedes actualizar todavía, es solo un aviso: no rompe nada, pero
significa que los *overrides* de versiones no se están aplicando.

### En Mac: "node: command not found" después de instalarlo

Casi seguro que lo instalaste con `brew install node@22` (o `node@24`). Esas
fórmulas son *keg-only*: Homebrew las instala pero no las enlaza. Añádelo al
PATH:

```bash
echo 'export PATH="/opt/homebrew/opt/node@22/bin:$PATH"' >> ~/.zprofile
source ~/.zprofile
node --version
```

O más sencillo: instálalo con el `.pkg` oficial de
[nodejs.org/en/download](https://nodejs.org/en/download).

### En Mac M1: errores de binarios al instalar (`EBADPLATFORM`, `darwin-arm64`)

No debería ocurrir: el proyecto trae registradas las versiones de Apple Silicon.
Si pasa, borra lo instalado y repite:

```bash
rm -rf node_modules artifacts/*/node_modules lib/*/node_modules
pnpm install
```

Comprueba también que **no** tienes un archivo `pnpm-workspace.replit.yaml`
sobrante de versiones antiguas del proyecto.

### He cambiado algo y sigo viendo lo viejo

Es la caché del navegador o del *service worker*. En el móvil, cierra la app del
todo y vuelve a abrirla. En el ordenador, recarga forzando: `Cmd+Shift+R` (Mac) o
`Ctrl+Shift+R` (Windows).

---

# Anexo — Chuleta de comandos

## En tu ordenador

| Para… | Comando |
|---|---|
| Meterte en la carpeta | `cd ~/Documents/LaLLoreria` |
| Traer cambios de GitHub | `git pull origin main` |
| Instalar dependencias | `pnpm install` |
| Arrancar la base de datos | `docker compose up -d` |
| Parar la base de datos | `docker compose down` |
| Arrancar el backend | `pnpm run dev:api` |
| Arrancar el frontend | `pnpm run dev:web` |
| Comprobar que no hay errores | `pnpm run typecheck` |
| Pasar los tests | `pnpm run test` |
| Conectarte al servidor | `ssh lloreria@TU_IP` |

## En el servidor

| Para… | Comando |
|---|---|
| Actualizar la app entera | `~/actualizar.sh` |
| Ver si el backend va | `sudo systemctl status lalloreria` |
| Reiniciar el backend | `sudo systemctl restart lalloreria` |
| Ver los registros del backend | `sudo journalctl -u lalloreria -n 100 --no-pager` |
| Ver los registros en directo | `sudo journalctl -u lalloreria -f` |
| Recargar nginx | `sudo systemctl reload nginx` |
| Comprobar nginx | `sudo nginx -t` |
| Espacio libre en disco | `df -h` |
| Memoria libre | `free -h` |
| Hacer una copia de la BD | `pg_dump "$DATABASE_URL" > respaldo.sql` |
| Salir del servidor | `exit` |

## Todas las variables de entorno

| Variable | ¿Obligatoria? | Para qué |
|---|---|---|
| `DATABASE_URL` | ✅ Sí | Dirección de la base de datos |
| `PORT` | ✅ Sí | Puerto del backend (8080) |
| `NODE_ENV` | ✅ Sí | `production` en el servidor |
| `CLERK_PUBLISHABLE_KEY` | ✅ Sí | Login (servidor) |
| `CLERK_SECRET_KEY` | ✅ Sí | Login (servidor, secreta) |
| `VITE_CLERK_PUBLISHABLE_KEY` | ✅ Sí | Login (se incrusta al compilar la web) |
| `VITE_CLERK_PROXY_URL` | Recomendada | Que Clerk funcione en tu dominio |
| `APP_BASE_URL` | Recomendada | Enlaces de los correos |
| `S3_BUCKET` | Para las fotos | Nombre del almacén |
| `S3_ENDPOINT` | Para las fotos | Dirección del almacén |
| `S3_ACCESS_KEY_ID` | Para las fotos | Usuario del almacén |
| `S3_SECRET_ACCESS_KEY` | Para las fotos | Contraseña del almacén |
| `S3_REGION` | Para las fotos | `auto` con Cloudflare R2 |
| `RESEND_API_KEY` | Para los correos | Clave de Resend |
| `EMAIL_FROM` | Para los correos | Remitente |
| `VAPID_PUBLIC_KEY` | Para las push | Clave pública |
| `VAPID_PRIVATE_KEY` | Para las push | Clave privada |
| `VAPID_SUBJECT` | Para las push | Tu correo de contacto |
| `AI_INTEGRATIONS_ANTHROPIC_API_KEY` | Para los poemas IA | Clave de Anthropic |
| `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` | Para los poemas IA | `https://api.anthropic.com` |

---

## Resumen de todo el proceso

```
1. Contratar VPS en IONOS (Ubuntu 24.04, mínimo 2 GB RAM)   ← paso 3.1
2. Comprar dominio y apuntarlo a la IP del VPS              ← pasos 3.2-3.3
3. Conectarse por SSH, actualizar, crear usuario, cortafuegos ← paso 3.4
4. Instalar Node.js, pnpm, nginx, PostgreSQL                ← paso 3.5
5. Crear la base de datos                                   ← paso 3.6
6. Clonar el código de GitHub                               ← paso 3.7
7. Rellenar el .env con todas las claves                    ← paso 3.8
8. Crear las tablas (db:push)                               ← paso 3.9
9. Compilar backend y frontend                              ← paso 3.10
10. Configurar Clerk en modo producción                     ← paso 3.11
11. Crear el servicio systemd                               ← paso 3.12
12. Configurar nginx                                        ← paso 3.13
13. Activar HTTPS con certbot                               ← paso 3.14
14. Comprobar que todo funciona                             ← paso 3.15
15. Configurar copias de seguridad                          ← parte 5
```

Suerte. Y si algo se rompe, respira hondo — para eso está la app. 💧
