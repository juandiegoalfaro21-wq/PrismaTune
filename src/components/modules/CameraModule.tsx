import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Grid3X3,
  Image as ImageIcon,
  RefreshCw,
  Square,
  Video,
} from 'lucide-react';
import { GalleryItem } from '../../types/prismatune';

interface CameraModuleProps {
  liquidGlass: boolean;
  latestThumb?: GalleryItem;
  onCaptureItem: (item: GalleryItem) => void;
  onOpenGallery: () => void;
}

export const CameraModule: React.FC<CameraModuleProps> = ({
  liquidGlass,
  latestThumb,
  onCaptureItem,
  onOpenGallery,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const flashTimerRef = useRef<number | null>(null);

  const [mode, setMode] = useState<'photo' | 'video'>('photo');
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [showGrid, setShowGrid] = useState(true);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [flashMsg, setFlashMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      setCameraError(null);
      setCameraReady(false);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Tu navegador no permite acceso directo a cámara.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing },
          audio: mode === 'video',
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraReady(true);
      } catch {
        setCameraError(
          'Permiso de cámara no concedido o sin hardware disponible. Puedes usar Captura Estudio.'
        );
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [facing, mode]);

  useEffect(() => {
    if (!recording) {
      setRecSec(0);
      return;
    }
    const timer = window.setInterval(() => setRecSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const notifySaved = (msg: string) => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    setFlashMsg(msg);
    flashTimerRef.current = window.setTimeout(() => {
      setFlashMsg(null);
      flashTimerRef.current = null;
    }, 1800);
  };

  const capturePhoto = () => {
    const canvas = document.createElement('canvas');
    const video = videoRef.current;

    if (cameraReady && video && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
    } else {
      // Studio snapshot fallback when no physical webcam is attached
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
        grad.addColorStop(0, '#1e1b2e');
        grad.addColorStop(0.5, '#881337');
        grad.addColorStop(1, '#090b10');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1080, 1080);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '600 44px sans-serif';
        ctx.fillText('PrismaTune Estudio', 72, 940);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.font = '400 28px monospace';
        ctx.fillText(new Date().toLocaleString('es-ES'), 72, 990);
      }
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const item: GalleryItem = {
      id: `photo-${Date.now()}`,
      kind: 'photo',
      title: `Foto ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`,
      createdAt: Date.now(),
      dataUrl,
      favorite: false,
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
    };
    onCaptureItem(item);
    notifySaved('Foto guardada en Galería');
  };

  const toggleVideoRecording = () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    if (!streamRef.current || typeof MediaRecorder === 'undefined') {
      notifySaved('Grabación de video requiere acceso activo a cámara');
      return;
    }

    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '';
    const recorder = mimeType
      ? new MediaRecorder(streamRef.current, { mimeType })
      : new MediaRecorder(streamRef.current);

    const startedAt = Date.now();
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        onCaptureItem({
          id: `video-${Date.now()}`,
          kind: 'video',
          title: `Video ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`,
          createdAt: Date.now(),
          dataUrl,
          durationSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
          favorite: false,
          sizeBytes: blob.size,
        });
        notifySaved('Video guardado en Galería');
      };
      reader.readAsDataURL(blob);
    };

    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  };

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Cámara PrismaTune</h2>
          <p className="text-xs text-slate-400">
            Captura fotos y clips de video directo en la galería local
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGrid((g) => !g)}
          aria-label="Alternar cuadrícula"
          className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
            showGrid ? 'bg-rose-600 text-white' : `${surface} text-slate-300`
          }`}
        >
          <Grid3X3 className="h-4 w-4" />
        </button>
      </div>

      {/* Viewfinder */}
      <div
        className={`relative flex-1 min-h-[290px] overflow-hidden rounded-3xl bg-black ${
          liquidGlass ? 'border border-white/20' : 'border border-slate-800'
        }`}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          className={`h-full min-h-[290px] w-full object-cover ${
            facing === 'user' ? 'scale-x-[-1]' : ''
          }`}
        />

        {cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#161822] via-[#271322] to-[#0a0c12] p-6 text-center">
            <Camera className="h-10 w-10 text-rose-300/80" />
            <p className="mt-3 max-w-xs text-xs text-slate-300">{cameraError}</p>
          </div>
        )}

        {/* Rule-of-thirds Grid */}
        {showGrid && (
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div key={idx} className="border border-white/10" />
            ))}
          </div>
        )}

        {/* Recording Indicator */}
        {recording && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-lg bg-rose-600/90 px-3 py-1 font-mono-tabular text-xs font-semibold text-white">
            REC {String(Math.floor(recSec / 60)).padStart(2, '0')}:
            {String(recSec % 60).padStart(2, '0')}
          </div>
        )}

        {flashMsg && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-xl bg-black/80 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md">
            {flashMsg}
          </div>
        )}
      </div>

      {/* Mode Selector + Shutter Bar */}
      <div className="flex flex-col gap-3">
        <div className={`mx-auto flex items-center gap-1 rounded-xl p-1 ${surface}`}>
          <button
            type="button"
            disabled={recording}
            onClick={() => setMode('photo')}
            className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition ${
              mode === 'photo' ? 'bg-rose-600 text-white' : 'text-slate-300'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Foto</span>
          </button>
          <button
            type="button"
            disabled={recording}
            onClick={() => setMode('video')}
            className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition ${
              mode === 'video' ? 'bg-rose-600 text-white' : 'text-slate-300'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            <span>Video</span>
          </button>
        </div>

        <div className="flex items-center justify-around">
          <button
            type="button"
            onClick={onOpenGallery}
            aria-label="Abrir galería"
            className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl ${surface}`}
          >
            {latestThumb && latestThumb.kind === 'photo' ? (
              <img
                src={latestThumb.dataUrl}
                alt="Última captura"
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-5 w-5 text-slate-200" />
            )}
          </button>

          <button
            type="button"
            onClick={mode === 'photo' ? capturePhoto : toggleVideoRecording}
            aria-label={mode === 'photo' ? 'Tomar fotografía' : recording ? 'Detener video' : 'Grabar video'}
            className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white/80 p-1 transition active:scale-95"
          >
            {mode === 'photo' ? (
              <span className="h-full w-full rounded-full bg-white" />
            ) : recording ? (
              <Square className="h-6 w-6 fill-rose-500 text-rose-500" />
            ) : (
              <span className="h-full w-full rounded-full bg-rose-600" />
            )}
          </button>

          <button
            type="button"
            disabled={recording}
            onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
            aria-label="Cambiar cámara frontal o trasera"
            className={`flex h-12 w-12 items-center justify-center rounded-2xl text-slate-200 ${surface}`}
          >
            <RefreshCw className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
