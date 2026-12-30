# PrismaTune v3.5.0 — Sistema Multimedia, Prisma Labs & Launcher Liquid Glass

Centro multimedia, reproductor de audio profesional y launcher todo-en-uno con diseño **Liquid Glass**, **Cover Flow 3D**, **Prisma Labs (15 Experiencias Musicales Avanzadas)**, **Ecualizador de Estudio de 4 vistas**, **7 visualizadores a 60 fps**, **Estudio Musical**, **Descubrimiento con IA**, **Podcasts RSS**, **Radio FM real**, **Compatibilidad Universal (2020–2026)**, **Modo Navideño automático (1–25 de diciembre)** y soporte nativo Android.

> **Versión actual:** `v3.5.0` (2026-12-24)  
> **Ver historial completo de cambios:** [`CHANGELOG.md`](./CHANGELOG.md)

---

## APK instalable incluido (listo para Android 7.0 a 15)

Este repositorio **ya incluye el APK real, compilado, alineado y firmado** (`v2 + v3`):
- **[`PrismaTune-v3.5.0.apk`](./PrismaTune-v3.5.0.apk)** (también en `downloads/PrismaTune-v3.5.0.apk`)
- **Paquete:** `com.prismatune.launcher` · **Versión:** `3.5.0` (`versionCode 350`) · **Android:** 7.0+ (`minSdk 24` / `targetSdk 34`)
- **Incluye:** **Prisma Labs (15 herramientas)**, **Compatibilidad Universal 2020–2026**, servidor HTTP local integrado (módulos ES, Web Audio API, cámara/micrófono y `localStorage`/`IndexedDB` sin conexión), puente nativo `MediaStore`, botones físicos de volumen interno, rotación horizontal/vertical (**Modo Cine**) y opción Launcher `HOME`.

> Al instalar en Android, si aparece *"Instalar apps de origen desconocido"*, autorízalo para tu navegador o gestor de archivos.

### Alternativas para publicar y compartir el APK
1. **GitHub Releases:** entra a tu repo → **Releases** → **Create a new release** (etiqueta `v3.5.0`) → arrastra **`PrismaTune-v3.5.0.apk`** → **Publish release**.
2. **GitHub Actions automático:** incluye [`.github/workflows/build-apk.yml`](./.github/workflows/build-apk.yml) para compilar y publicar nuevas versiones del APK en **Releases** y **Actions**.
3. **Página pública `/apk` integrada:** al publicar la app, cualquier persona puede abrir **`/apk`** y bajar el APK directo.
4. **Respaldo rápido en la nube:** Google Drive (*Cualquier persona con el enlace*), MediaFire o MEGA.

### Opción rápida con el ZIP incluido
También se incluye el paquete web listo para convertidores **ZIP a APK** en:
- `downloads/PrismaTune-APK.zip` (con `index.html`, `manifest.json`, íconos y todos los recursos en rutas relativas `./`).

### Nuevo en v3.5.0: Prisma Labs (15 Experiencias Musicales Avanzadas)
1. Cirugía musical (aislamiento DSP de voz, graves, batería e instrumentos estéreo + export WAV).
2. Concierto virtual 360° interactivo al ritmo de la música.
3. Compositor inteligente con piano roll, reproducción real y exportación **WAV / MIDI**.
4. Análisis forense de audio (espectrograma FFT, onda, clipping, silencios y cortes).
5. Instrumentos en realidad aumentada (cámara real + piano, batería y guitarra).
6. Álbumes tridimensionales con tacto y giroscopio.
7. Inteligencia emocional musical (energía en vivo y filtro por ánimo).
8. Simulador acústico en vivo (Estudio, Sala, Concierto, Estadio, Catedral, Club, Auto).
9. Banda virtual sincronizada (baterista, guitarrista, pianista y cantante).
10. Máquina del tiempo musical (60s, 70s, 80s, 90s, 2000s, Hoy + estética y EQ de época).
11. Generador de videoclips (6 estilos 60 fps + grabación `.webm`).
12. Restauración de grabaciones antiguas (ruido, clics, claridad, compresión, normalizar + WAV).
13. Atlas musical mundial (mapa global + escalas regionales audibles).
14. Transformador de arreglos (7 estilos con reproducción y export MIDI/WAV).
15. Universo musical (galaxia interactiva con zoom y reproducción directa).

### Compatibilidad Universal (2020–2026)
- **Samsung Galaxy (APK + Web/PWA):** S20–S26, Note20, Z Fold2–Z Fold7, Z Flip–Z Flip7 FE, A01–A73/A56 (incl. A01/A03 Core con Modo Ligero), M01–M62, F02s–F62 y C55.
- **HONOR (APK + Web/PWA):** View30/Pro, 30–400, X5–X9c/X10–X40, Play4, 9A/9C/9S, V40, Magic3–Magic8 y Magic V–V5.
- **iPhone (Safari PWA):** SE (2.ª y 3.ª gen), 12 mini–17 Pro Max, 16e y iPhone Air (iOS no instala archivos `.apk`; se instala desde **Safari → Compartir → Agregar a pantalla de inicio**).
- Incluye panel buscable en **Ajustes → Compatibilidad Universal** con detección automática de equipo y Modo Ligero para gama de entrada/baja RAM.

---

## Todo lo que incluye PrismaTune v3.5.0

### 1. Reproductor Principal & Diseño Visual
- **Carrusel Cover Flow 3D** con iluminación, sombras suaves y reflejos Liquid Glass.
- **Fondo dinámico aurora** que se tiñe automáticamente con el color dominante de la carátula activa.
- **Barra superior flotante** y **controles inferiores translúcidos** con barra de progreso ondulada animada.
- **Click Wheel clásico carmesí** opcional con sonido de clic.
- **Volumen interno independiente** e **indicador real de batería** (`navigator.getBattery()`).
- **4 temas visuales**: Oscuro Liquid Glass, Claro Liquid Glass, Walkman Classic y Futurista.
- **Accesibilidad**: modos **Texto Grande** y **Alto Contraste**.
- **Modo Navideño automático**: se activa únicamente del **1 al 25 de diciembre** (nieve realista, pueblo navideño, luces y barra temática con casita, árbol y muñeco de nieve) y se bloquea automáticamente fuera de esas fechas.

### 2. Ecualizador Profesional de 4 Vistas + Rack DSP Real
1. **Sliders Verticales (5, 10, 20 y hasta 31 bandas ISO)** con faders luminosos, `Reset`, `Save`, `Custom`, `Equ`, `Tone`, `Limit` y curva en vivo.
2. **Ecualizador Limpio Móvil** con curva continua y nodos arrastrables.
3. **Paramétrico Profesional (estilo FabFilter)** de 6 bandas (`Bell`, `Shelf`, `Low/High Cut`) sobre analizador FFT en vivo.
4. **Hardware / Studio Rack** con perillas rotativas SVG (`LLF`, `LF`, `MF`, `HF`, `Gain`, `Thresh`, `Ratio`, `Q`, `Attack`, `Release`) y medidores **RMS / Peak / LUFS / CLIP**.
- **25 presets de estudio** + presets personalizados.
- **DSP real (Web Audio API)**: Reverb por salas (Estudio, Club, Sala, Estadio, Catedral), Eco/Delay, Chorus, Flanger, Phaser, Distorsión, Loudness, Excitador armónico, Reducción de ruido, Compresor, Limitador brickwall, Balance L/R, Mono, Velocidad (0.5x–2x) y Audio Espacial 3D.
- **14 perfiles de sonido**: `Sony ClearAudio`, `Walkman Hi-Res`, `iPod Classic`, `Hi-Fi`, `Espacial (Dolby-style)`, `DJ Club`, `Karaoke`, `Fiesta`, `Estudio`, `Cine`, `Retro`, `Coche`, `Ahorro` y `Estándar`.

### 3. Visualizadores 60 fps & Modo Película
- **7 modos**: `Espectro`, `Barras 3D`, `Ondas`, `Circular`, `Partículas`, `MilkDrop` y `Bajos/Agudos`.
- Medición en vivo de **RMS / Peak / CLIP**.
- **Modo Cine horizontal** con bloqueo de rotación (`landscape`), pantalla completa y soporte nativo Android (`fullSensor`).

### 4. Estudio Musical e Instrumentos Virtuales
- **10 instrumentos sintetizados**: Piano, Guitarra, Bajo, Violín, Flauta, Arpa, Órgano, Saxofón, Trompeta y Synth.
- **Caja de ritmos de 16 pasos** (Kick, Snare, Hi-Hat, Clap).
- **Metrónomo** con Tap Tempo y compases `3/4`, `4/4` y `6/8`.
- **Afinador cromático real** con micrófono.

### 5. Descubrimiento IA, Podcasts RSS & Radio
- **Asistente Musical con IA** (recomendaciones, análisis, BPM, tonalidad, acordes y playlists vía `/api/ai/music-assistant` — requiere `GEMINI_API_KEY` en el servidor).
- **18 géneros mundiales**.
- **Podcasts y Audiolibros RSS reales** (Radio Ambulante, TED en Español, Song Exploder o feeds propios) con velocidad variable y memoria de posición.
- **Radio FM real en español** (Costa Rica y respaldo).
- **Spotify y SoundCloud integrados**.

### 6. Biblioteca Local, Estadísticas & Utilidades
- Soporte de música local real (240+ extensiones, carpetas reales, transcodificación FFmpeg y MIDI).
- Crossfade, Temporizador de sueño, Letras `.lrc` sincronizadas, Cola inteligente, Editor de etiquetas/carátulas, Recortador de tonos `.wav`.
- Estadísticas reales de escucha, gráficos Top Artistas / Canciones / Géneros, ficha técnica y exportación **M3U8**.
- Transferencia Wi-Fi local (`/wifi-upload`), Bluetooth/audífonos reales, Video local, Modo Coche, Calculadora, Calendario, Cámara, Galería, Notas, Grabadora de voz, Brújula/Linterna, Reloj/Temporizador, Diagnósticos y respaldo JSON.
- Bloqueo por **PIN SHA-256** para la sección de Aplicaciones.

---

## Notas honestas de hardware y licencias
- Algunas tecnologías propietarias o dependientes de hardware (**Dolby Atmos certificado**, **decodificación DSD nativa** y **sintonizador FM físico**) dependen del dispositivo Android y sus licencias del fabricante; PrismaTune incluye equivalentes DSP/streaming reales por software donde aplica.
- El **Asistente Musical IA** y el **proxy de Podcasts RSS** requieren ejecutar el backend (`server.ts`) con `GEMINI_API_KEY` configurada (ver `.env.example`).

---

## Desarrollo local
```bash
npm install
npm run dev      # Inicia frontend + backend en http://localhost:3000
npm run lint     # Verificación TypeScript
npm run build    # Compilación de producción
```
