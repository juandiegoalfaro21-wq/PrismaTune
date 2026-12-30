# Historial de cambios — PrismaTune

## v3.5.0 — 2026-12-24 (Prisma Labs + Compatibilidad Universal + Estudio Pro)

### Nuevo módulo: Prisma Labs / Experiencias Musicales Avanzadas (15 herramientas reales)
1. **Cirugía musical con IA (DSP Mid/Side real):** aísla o atenúa voz (centro), graves, batería/transientes e instrumentos estéreo con presets rápidos (Solo Voz, Karaoke, Solo Graves, Instrumental) y exportación `.wav` (*aviso claro donde separación neuronal avanzada requiere motor/API*).
2. **Concierto virtual 360°:** escenario tridimensional panorámico con luces volumétricas, láseres, pantalla LED y público reaccionando al ritmo en vivo con arrastre de cámara 360°.
3. **Compositor inteligente:** crea melodías originales a partir de género, estado de ánimo, BPM, tonalidad y compases, con piano roll visual, reproducción real, guía IA opcional (`/api/ai/music-assistant`) y exportación **WAV y MIDI (`.mid`)**.
4. **Análisis forense de audio:** inspecciona archivos reales mostrando forma de onda, espectrograma FFT, frecuencia de muestreo, bitrate estimado, canales, picos, clipping, silencios y cortes abruptos detectados.
5. **Instrumentos en realidad aumentada (AR):** usa la cámara real (`getUserMedia`) para superponer piano, batería y guitarra táctiles con sonido sintetizado real.
6. **Álbumes tridimensionales:** carátulas interactivas en 3D con relieve, reflejo especular y control táctil o por **giroscopio** real (`DeviceOrientationEvent`).
7. **Inteligencia emocional musical:** detecta energía en vivo y filtra tu biblioteca por estado de ánimo (Feliz, Relajado, Fiesta, Concentración, Triste, Energía alta).
8. **Simulador acústico en vivo:** aplica en tiempo real la acústica de 7 espacios reales (Estudio, Sala, Concierto, Estadio, Catedral, Club, Auto) mediante reverberación convolver y EQ.
9. **Banda virtual sincronizada:** 4 músicos animados (baterista, guitarrista, pianista y cantante) que se mueven al compás de graves, medios y agudos.
10. **Máquina del tiempo musical:** viaja por décadas (60s, 70s, 80s, 90s, 2000s, Hoy) y regiones, cambiando estética visual, curva EQ de época y recomendaciones IA opcionales.
11. **Generador de videoclips:** 6 escenas visuales animadas a 60 fps (Ondas, Partículas, Paisajes, Neón, Fuego, Lluvia) con pantalla completa y grabación/descarga **`.webm`**.
12. **Restauración de grabaciones antiguas:** reducción de ruido/siseo, limpieza de clics, claridad vocal, compresión inteligente, normalización, comparador A/B y exportación `.wav`.
13. **Atlas musical mundial:** mapa global interactivo para explorar géneros, instrumentos y artistas de América, Europa, África y Asia con muestras de escala audibles.
14. **Transformador de arreglos:** convierte una melodía en 7 conjuntos (Orquesta, Piano solo, Guitarra acústica, Banda de rock, Sintetizador, Cuarteto de cuerdas, Versión acústica) con exportación `.mid`/`.wav`.
15. **Universo musical:** galaxia/constelación interactiva con zoom y arrastre que conecta canciones, artistas y géneros para explorar y reproducir al instante.

### Compatibilidad Universal (2020–2026)
- Nuevo panel buscable en **Ajustes → Compatibilidad Universal** con detección automática del dispositivo y **Modo Ligero** para equipos de baja RAM.
- **Samsung Galaxy (APK + Web/PWA):** S20–S26 (incl. FE/+/Ultra/Edge), Note20, Z Fold2–Z Fold7, Z Flip–Z Flip7 FE, A01–A73/A56 (incl. Core), M01–M62, F02s–F62 y C55.
- **HONOR (APK + Web/PWA):** View30/Pro, 30–400, X5–X9c / X10–X40, Play4, 9A/9C/9S, V40, Magic3–Magic8 y Magic V–V5.
- **iPhone (Safari PWA):** SE (2.ª y 3.ª gen), 12 mini–17 Pro Max, 16e y iPhone Air (*iOS no instala `.apk`; se instala desde Safari → Compartir → Agregar a pantalla de inicio*).
- Reglas CSS de safe-area (Dynamic Island / Notch / Home Indicator), fallback `100vh`/`100dvh`, fallback sin `backdrop-filter` y adaptación para pantallas plegables.

### Ecualizador Profesional de 4 Vistas, Visualizadores & Centro Multimedia
- **4 modos de Ecualizador:** Sliders Verticales (5/10/20/31 bandas ISO), Curva Móvil arrastrable, Paramétrico de 6 bandas sobre FFT y Rack Hardware con perillas SVG + medidores **RMS / Peak / LUFS / CLIP** + 25 presets + DSP real (Reverb, Eco, Chorus, Flanger, Phaser, Distorsión, Loudness, Air, Compresor, Limitador, Balance, Mono, Velocidad, Audio Espacial 3D).
- **7 visualizadores 60 fps** + **Modo Cine horizontal** (`fullSensor` nativo en Android).
- **Estudio Musical:** 10 instrumentos sintetizados, caja de ritmos de 16 pasos, metrónomo con Tap Tempo y afinador cromático con micrófono.
- **Descubrimiento IA**, **Podcasts RSS reales**, **Estadísticas con exportación M3U8**, **14 perfiles de sonido**, **4 temas visuales** y **Accesibilidad** (Texto Grande / Alto Contraste).
- **Corrección crítica WebKit/Safari:** `StereoPannerNode.channelCountMode` cambiado de `'max'` a `'clamped-max'` en `applyEQNodes` para evitar `NotSupportedError` al cargar pistas.

### Funciones previas conservadas al 100%
- Cover Flow 3D Liquid Glass, fondo aurora dinámico por carátula, música local real (240+ extensiones, FFmpeg y MIDI), Radio FM real CR, Spotify/SoundCloud, Bluetooth real, Transferencia Wi-Fi, Modo Navideño automático (1–25 dic, bloqueado el resto del año), PIN SHA-256, Click Wheel carmesí, calculadora, calendario, cámara, galería, notas, grabadora, brújula/linterna, reloj, video local, Modo Coche, batería real y volumen interno independiente.
