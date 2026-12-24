# Historial de cambios — PrismaTune

## v4.0.0 — 2026-12-24 (Edición Estudio Profesional & Centro Multimedia Completo)

### Ecualizador Profesional de 4 Vistas + Rack DSP Real
- **Modo Sliders Verticales (5, 10, 20 y hasta 31 bandas ISO)**: preamplificador inteligente anti-saturación, bandas luminosas (graves/medios/agudos), botones `Reset`, `Save`, `Custom`, `Equ`, `Tone`, `Limit` y curva de respuesta en vivo.
- **Modo Ecualizador Limpio Móvil**: curva interactiva arrastrable por nodos con interruptor de encendido/apagado rápido.
- **Modo Paramétrico Profesional (estilo FabFilter)**: 6 filtros editables (`Bell`, `Low/High Shelf`, `Low/High Cut / Pasabanda`) sobre analizador FFT en tiempo real.
- **Modo Hardware / Studio Rack**: perillas rotativas SVG (`LLF`, `LF`, `MF`, `HF`, `Gain`, `Thresh`, `Ratio`, `Q`, `Attack`, `Release`), analizador de espectro y medidores en tiempo real **RMS / Peak / LUFS / CLIP**.
- **25 presets de estudio** + presets personalizados guardados localmente.
- **Efectos DSP reales con Web Audio API**: Reverb por salas (`Estudio`, `Club`, `Sala`, `Estadio`, `Catedral`), Eco/Delay con feedback, Chorus, Flanger, Phaser, Distorsión cálida, Loudness, Excitador armónico (Air), Reducción de ruido, Compresor, Limitador brickwall, Balance L/R, Mono, Velocidad de reproducción (0.5x–2x) y Audio Espacial 3D.

### 7 Visualizadores 60 fps + Modo Película (Horizontal)
- **7 modos seleccionables**: `Espectro`, `Barras 3D`, `Ondas`, `Circular`, `Partículas`, `MilkDrop` y `Bajos/Agudos`.
- Lectura en vivo de **RMS / Peak / CLIP**.
- **Modo Cine**: bloqueo de orientación horizontal (`landscape`) + pantalla completa + diseño adaptable vertical/horizontal (también habilitado nativamente en Android con `fullSensor`).

### Estudio Musical e Instrumentos Virtuales (Web Audio Real)
- **10 instrumentos sintetizados**: Piano, Guitarra, Bajo, Violín, Flauta, Arpa, Órgano, Saxofón, Trompeta y Synth con cambio de octava.
- **Caja de ritmos de 16 pasos** (Kick, Snare, Hi-Hat, Clap + BPM ajustable).
- **Metrónomo** con Tap Tempo y compases `3/4`, `4/4` y `6/8`.
- **Afinador cromático real** usando el micrófono (detección de tono por autocorrelación).

### Descubrimiento IA, Géneros Mundiales y Podcasts RSS
- **Asistente Musical con IA** (`/api/ai/music-assistant` con `@google/genai` y respuestas estructuradas JSON: recomendaciones, análisis de canción, acordes, BPM, tonalidad, mood y armado de playlists).
- **18 géneros mundiales** y accesos directos a Radio CR y Spotify.
- **Podcasts y Audiolibros RSS reales** (`/api/podcasts/feed`): carga segura de feeds RSS (Radio Ambulante, TED en Español, Song Exploder o cualquier URL personalizada), control de velocidad (0.8x–2x) y progreso de reproducción guardado en `localStorage`.

### Estadísticas, Metadatos Técnicos y Exportación
- KPIs reales de la biblioteca local, gráficos de **Top Artistas**, **Top Canciones** y **Géneros**.
- Ficha técnica completa de la pista activa (subgénero, productor, sello, año, país, idioma, frecuencia de muestreo, bitrate, profundidad de bits).
- Exportación real de playlists en formato **M3U8**.

### Perfiles de Sonido Especiales, Temas y Accesibilidad
- **14 perfiles de sonido**: `Sony ClearAudio`, `Walkman Hi-Res`, `iPod Classic`, `Hi-Fi`, `Espacial (Dolby-style)`, `DJ Club`, `Karaoke`, `Fiesta`, `Estudio`, `Cine`, `Retro`, `Coche`, `Ahorro` y `Estándar`.
- **4 temas visuales**: `Oscuro Liquid Glass`, `Claro Liquid Glass`, `Walkman Classic` y `Futurista`.
- **Accesibilidad**: modos `Texto Grande` y `Alto Contraste`.
- Indicadores honestos de compatibilidad de hardware/licencia (Dolby Atmos, DSD y FM física dependen del dispositivo).

### Correcciones y Estabilidad
- **Corregido error crítico en `applyEQNodes` (`NotSupportedError` en `StereoPannerNode.channelCountMode`)**: reemplazado `'max'` (no válido según la especificación Web Audio API, especialmente en Safari/WebKit) por `'clamped-max'` con validación segura de rango y `try/catch`.
- `android-launcher/AndroidManifest.xml` actualizado a `android:screenOrientation="fullSensor"` para soportar rotación horizontal/vertical nativa en APK.
- `downloads/PrismaTune-APK.zip` regenerado con la compilación v4.0.0 completa y rutas relativas (`./`).
- Agregado flujo automático **GitHub Actions** (`.github/workflows/build-apk.yml`) para compilar y publicar el archivo real `PrismaTune-v4.0.0.apk` en **GitHub Releases**.

---

## v3.x — Funcionalidades Previas Conservadas al 100%
- **Diseño Liquid Glass / Cover Flow 3D** (estilo Black Hole Music) con fondo aurora dinámico extraído del color dominante de cada carátula.
- **Reproductor de música local real** con soporte universal (240+ extensiones, transcodificación FFmpeg `/api/audio/transcode`, renderizado MIDI y carpetas reales).
- **Funciones Pro de audio**: Crossfade, Temporizador de sueño, Letras sincronizadas `.lrc`, Cola inteligente, Editor de etiquetas/carátulas, Recortador de tonos `.wav`.
- **Modo Navideño automático** (activo solo del **1 al 25 de diciembre** inclusive; bloqueado automáticamente del 26 de diciembre al 30 de noviembre) con nieve realista, pueblo navideño, luces y barra ondulada temática (casita, árbol, muñeco de nieve).
- **Radio FM real en español** (emisoras de Costa Rica y respaldo).
- **Spotify y SoundCloud integrados**, **Bluetooth / audífonos reales**, **Transferencia Wi-Fi local** (`/wifi-upload`).
- **Utilidades completas**: Reproductor de video local, Modo Coche, Calculadora, Calendario, Cámara, Galería, Notas, Grabadora de voz, Brújula/Linterna, Reloj/Temporizador, Diagnósticos y respaldo/restauración JSON.
- **Seguridad y sistema**: Bloqueo por PIN SHA-256 para la sección de Aplicaciones, Click Wheel clásico carmesí, búsqueda por voz, vibración háptica, ahorro de energía, indicador de batería real y volumen interno independiente.
