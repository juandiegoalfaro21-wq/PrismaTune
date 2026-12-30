import React, { useEffect, useRef, useState } from 'react';
import { Download, Mic, Pause, Play, Square, Trash2 } from 'lucide-react';

interface VoiceRecorderModuleProps {
  liquidGlass: boolean;
  internalVolume: number;
  onPauseMainAudio: () => void;
}

interface RecordedClip {
  id: string;
  title: string;
  url: string;
  durationSec: number;
  createdAt: number;
}

export const VoiceRecorderModule: React.FC<VoiceRecorderModuleProps> = ({
  liquidGlass,
  internalVolume,
  onPauseMainAudio,
}) => {
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [clips, setClips] = useState<RecordedClip[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clipsRef = useRef<RecordedClip[]>([]);
  const mountedRef = useRef(true);
  useEffect(() => {
    clipsRef.current = clips;
  }, [clips]);

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setRecSec((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, internalVolume));
    }
  }, [internalVolume]);

  useEffect(() => {
    mountedRef.current = true;
    const stopClips = (ev?: Event) => {
      const detail = (ev as CustomEvent<{ source?: string }> | undefined)?.detail;
      if (detail?.source === 'recorder') return;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      }
      setPlayingId(null);
    };
    window.addEventListener('prismatune:stop-external-audio', stopClips);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('prismatune:stop-external-audio', stopClips);
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
      stopClips();
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
    };
  }, []);

  const toggleRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }

    setError(null);
    onPauseMainAudio();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Tu navegador no soporta grabación de micrófono.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const startedAt = Date.now();
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (!mountedRef.current) return;
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        const url = URL.createObjectURL(blob);
        const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        setClips((prev) => [
          {
            id: `rec-${Date.now()}`,
            title: `Nota de voz ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`,
            url,
            durationSec,
            createdAt: Date.now(),
          },
          ...prev,
        ]);
        setRecSec(0);
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('No se otorgó permiso de micrófono para grabar.');
    }
  };

  const togglePlayClip = (clip: RecordedClip) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingId === clip.id) {
      audio.pause();
      setPlayingId(null);
      return;
    }
    onPauseMainAudio();
    window.dispatchEvent(
      new CustomEvent('prismatune:stop-external-audio', { detail: { source: 'recorder' } })
    );
    window.dispatchEvent(new Event('prismatune:stop-radio'));
    audio.src = clip.url;
    audio.volume = Math.max(0, Math.min(1, internalVolume));
    audio
      .play()
      .then(() => setPlayingId(clip.id))
      .catch(() => setPlayingId(null));
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <audio ref={audioRef} onEnded={() => setPlayingId(null)} />

      <div>
        <h2 className="font-display text-xl font-semibold text-white">Grabadora de Voz</h2>
        <p className="text-xs text-slate-400">
          Graba audio real desde tu micrófono y reprodúcelo o descárgalo
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100">
          {error}
        </div>
      )}

      <div className={`flex flex-col items-center gap-4 rounded-3xl p-6 text-center ${card}`}>
        <div className="font-mono-tabular text-4xl font-bold text-white">
          {String(Math.floor(recSec / 60)).padStart(2, '0')}:
          {String(recSec % 60).padStart(2, '0')}
        </div>
        <button
          type="button"
          onClick={toggleRecording}
          className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 ${
            recording ? 'bg-rose-600 animate-pulse' : 'bg-gradient-to-br from-rose-500 to-rose-700'
          }`}
          aria-label={recording ? 'Detener grabación' : 'Iniciar grabación de voz'}
        >
          {recording ? <Square className="h-6 w-6 fill-current" /> : <Mic className="h-7 w-7" />}
        </button>
        <div className="text-xs text-slate-300">
          {recording ? 'Grabando desde el micrófono...' : 'Toca el micrófono para grabar'}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {clips.map((clip) => (
          <div
            key={clip.id}
            className={`flex items-center justify-between gap-2 rounded-2xl p-3 ${surface}`}
          >
            <button
              type="button"
              onClick={() => togglePlayClip(clip)}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                {playingId === clip.id ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current translate-x-0.5" />
                )}
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-white">{clip.title}</div>
                <div className="font-mono-tabular text-xs text-slate-400">
                  {clip.durationSec}s
                </div>
              </div>
            </button>
            <div className="flex items-center gap-1">
              <a
                href={clip.url}
                download={`${clip.title}.webm`}
                aria-label="Descargar grabación"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
              >
                <Download className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={() => {
                  if (playingId === clip.id) {
                    audioRef.current?.pause();
                    setPlayingId(null);
                  }
                  URL.revokeObjectURL(clip.url);
                  setClips((prev) => prev.filter((c) => c.id !== clip.id));
                }}
                aria-label="Eliminar grabación"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
