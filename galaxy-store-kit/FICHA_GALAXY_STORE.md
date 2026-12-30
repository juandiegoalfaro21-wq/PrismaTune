# Paquete de Publicación — Samsung Galaxy Store (PrismaTune v1.0.0)

> **Nota importante:** Este paquete fue preparado sin modificar una sola línea del código fuente ni de las funciones de la aplicación.

---

## 1. Datos oficiales de la ficha de tienda

- **Nombre de la aplicación:** PrismaTune
- **Subtítulo / Descripción corta (78 caracteres):**
  Reproductor musical Liquid Glass con ecualizador 3D, Cover Flow y Radio FM.
- **Versión de lanzamiento en tienda:** `v1.0.0` (nota: el binario actual ya compilado en `/download/PrismaTune-v3.5.0.apk` tiene `versionName="3.5.0"` y `versionCode="350"`; si deseas que en Galaxy Store figure estrictamente como `1.0.0`, se ajusta solo al generar el AAB/APK de lanzamiento antes de firmar).
- **Package ID / Application ID:** `com.prismatune.launcher`
- **Categoría principal:** Música y audio
- **Precio:** Gratis (sin compras dentro de la aplicación)
- **Idioma principal:** Español (ES / LATAM)
- **Correo de soporte / contacto:** `juandiegoalfaro21@gmail.com`

---

## 2. Descripción larga (lista para copiar y pegar)

PrismaTune es un reproductor de música y centro multimedia todo-en-uno con estética Liquid Glass de alta resolución, diseñado para ofrecer una experiencia fluida en teléfonos y tablets Android (incluyendo toda la línea Samsung Galaxy).

**Funciones principales:**
- **Reproductor de música local:** compatible con MP3, WAV, FLAC, M4A, OGG y AAC, carátulas integradas, listas de reproducción, cola de reproducción, control de volumen interno independiente y editor de etiquetas/carátulas.
- **Cover Flow 3D y fondo dinámico:** carrusel tridimensional de carátulas que adapta el fondo al color dominante de cada álbum, con soporte de giro vertical/horizontal.
- **Ecualizador profesional 3D y paramétrico:** 31 bandas, curva paramétrica, perillas de ajuste, presets listos y guardado automático sin distorsión.
- **Barra ondulada animada:** efectos visuales reactivos (ondulación, serpiente, temblor y progreso estándar).
- **Radio FM en vivo y streaming:** emisoras en español integradas, además de acceso directo a Spotify, SoundCloud y podcasts RSS.
- **Prisma Labs:** herramientas avanzadas de audio (concierto virtual 360°, simulador acústico, restauración de audio, análisis forense, banda virtual, compositor, generador de videoclips y atlas musical mundial).
- **Herramientas integradas:** soporte Bluetooth real para audífonos/altavoces, indicador de batería real, grabadora de voz, cortador de tonos WAV, reproductor de video local, cámara, galería, calculadora, calendario, reloj/temporizador y modo coche.
- **Modo Navideño automático:** se activa exclusivamente entre el 1 y el 25 de diciembre.
- **Privacidad local:** tu biblioteca musical, listas, fotos y ajustes se guardan localmente en tu dispositivo.

---

## 3. Clasificación de contenido y requisitos legales

- **Clasificación sugerida:** **Todos los públicos (PEGI 3 / Everyone / 0+)**.
  - Sin violencia, sin lenguaje ofensivo, sin apuestas, sin compras integradas ni anuncios invasivos.
  - Incluye acceso opcional a emisoras de radio/podcasts externos y enlaces integrados a Spotify/SoundCloud (sujetos a las políticas de cada plataforma).
- **Política de privacidad:** usar los archivos incluidos en esta carpeta (`POLITICA_DE_PRIVACIDAD.md` o `politica-privacidad.html`). Al subirlo a un sitio público (por ejemplo GitHub Pages o publicando esta app), pega la URL pública en el campo **Privacy Policy URL** del Seller Portal.

---

## 4. Justificación de permisos (para la revisión de Samsung)

- `READ_MEDIA_AUDIO` / `READ_EXTERNAL_STORAGE`: cargar archivos de música local (MP3, WAV, FLAC, M4A).
- `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO`: mostrar fotos/videos de la galería local y cambiar carátulas.
- `BLUETOOTH_CONNECT` / `BLUETOOTH_SCAN`: detectar y mostrar dispositivos de audio Bluetooth reales.
- `CAMERA`: usar el módulo de Cámara integrado e instrumentos en realidad aumentada.
- `RECORD_AUDIO`: usar la Grabadora de Voz y el afinador.
- `INTERNET` / `ACCESS_NETWORK_STATE`: reproducir Radio FM en vivo, podcasts RSS y accesos de streaming.
- `WAKE_LOCK`: evitar que la pantalla se apague durante la reproducción en modo visualizador/coche.

> **Aviso sobre `HOME` intent:** el manifiesto actual incluye la categoría `android.intent.category.HOME` porque PrismaTune funciona también como launcher. Si el equipo de revisión de Samsung pide una aclaración, indica que es una función opcional de launcher multimedia o genera una variante de tienda sin la categoría `HOME` si deseas publicarlo exclusivamente como reproductor estándar.

---

## 5. Activos gráficos incluidos en esta carpeta

- **Íconos (`galaxy-store-kit/icons/`):**
  - `icon-512x512.png` — **512 × 512 px PNG** (tamaño oficial exigido por Samsung Galaxy Store, < 1 MB).
  - `icon-maskable-512x512.png` — 512 × 512 px PNG (variante adaptativa).
  - `icon-192x192.png` — 192 × 192 px PNG (vista previa / launcher).
- **Imágenes promocionales verticales 9:16 (`galaxy-store-kit/screenshots/`):**
  - `01-coverflow-3d.jpg`
  - `02-ecualizador-pro-3d.jpg`
  - `03-radio-fm-streaming.jpg`
  - `04-prisma-labs.jpg`
  - *Nota honesta:* estas 4 imágenes son gráficos promocionales limpios sin texto ni marcos. Si el revisor de Samsung solicita capturas reales tomadas directamente desde la pantalla de un Samsung Galaxy, puedes reemplazarlas por 4 capturas de tu propio teléfono.

---

## 6. Portal oficial de Samsung y aviso importante sobre cuenta gratuita

- **Portal oficial (registro gratuito):** https://seller.samsungapps.com/
- **Aviso clave sobre cuentas individuales vs. comerciales:** aunque publicar en Galaxy Store es **gratis** (sin tarifa de registro de $25 como en Google Play), Samsung exige actualmente **Commercial Seller Status** (perfil de vendedor comercial con número **D-U-N-S** de Dun & Bradstreet) para distribuir aplicaciones Android, incluso si son completamente gratuitas.
- **Si NO tienes número D-U-N-S todavía**, puedes distribuir el APK gratis al público sin coste ni registro de empresa mediante:
  1. **GitHub Releases** (el repositorio ya incluye `.github/workflows/build-apk.yml` para compilar y publicar el APK automáticamente).
  2. **Descarga directa desde tu enlace publicado** (`/apk` -> `/download/PrismaTune-v3.5.0.apk`).

---

## 7. Pasos exactos para subir PrismaTune a Samsung Galaxy Store (sin programar)

1. **Conecta tu proyecto a GitHub** usando el botón **GitHub** del chat (así podrás generar un APK/AAB nuevo y firmado con un clic en GitHub Actions cuando quieras).
2. **Publica la política de privacidad** (puedes publicar `politica-privacidad.html` en GitHub Pages o en un hosting gratuito y copiar su URL `https://...`).
3. **Crea y verifica tu cuenta** en https://seller.samsungapps.com/ usando tu Samsung Account (`juandiegoalfaro21@gmail.com`) y solicita el **Commercial Seller Status**.
4. Dentro del panel de Samsung, pulsa **Add New App → Android**.
5. En la pestaña **Binary**, sube tu archivo **APK/AAB** firmado:
   - Archivo instalable actual ya disponible en esta app: `/download/PrismaTune-v3.5.0.apk` (también descargable desde `/apk`).
   - *Importante:* para la publicación definitiva en producción en Galaxy Store (en especial en formato `.aab`), firma el binario con tu propia llave `.jks` de producción en Android Studio o en GitHub Actions antes de enviarlo a revisión (el entorno de prueba actual no dispone de Android SDK para refirmar binarios).
6. En **App Information**, pega el **Nombre**, **Descripción corta**, **Descripción larga**, categoría **Música y audio**, idioma **Español** y precio **Free**.
7. Sube `icons/icon-512x512.png` y las 4 imágenes de `screenshots/`.
8. En **Privacy & Rating**, pega la URL pública de tu política de privacidad y selecciona clasificación **Todos los públicos (PEGI 3 / 0+)**.
9. Pulsa **Save** y luego **Submit**. El equipo de Samsung revisa la app y te notifica por correo cuando quede publicada en Galaxy Store.
