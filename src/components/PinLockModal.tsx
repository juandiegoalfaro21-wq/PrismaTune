import React, { useEffect, useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import { sha256Hex } from '../services/haptics';

interface PinLockModalProps {
  open: boolean;
  mode: 'unlock' | 'setup';
  expectedHash: string;
  title?: string;
  subtitle?: string;
  onSuccess: (newHash?: string) => void;
  onCancel: () => void;
}

export const PinLockModal: React.FC<PinLockModalProps> = ({
  open,
  mode,
  expectedHash,
  title,
  subtitle,
  onSuccess,
  onCancel,
}) => {
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setDigits('');
      setFirstPin('');
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const pushDigit = async (d: string) => {
    setError('');
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);

    if (next.length === 4) {
      if (mode === 'unlock') {
        const hash = await sha256Hex(next);
        if (hash === expectedHash) {
          setDigits('');
          onSuccess();
        } else {
          setError('PIN incorrecto. Intenta de nuevo.');
          setDigits('');
        }
      } else {
        if (!firstPin) {
          setFirstPin(next);
          setDigits('');
        } else if (next === firstPin) {
          const hash = await sha256Hex(next);
          setDigits('');
          setFirstPin('');
          onSuccess(hash);
        } else {
          setError('Los PIN no coinciden. Vuelve a empezar.');
          setFirstPin('');
          setDigits('');
        }
      }
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

  return (
    <div
      className="anim-backdrop-enter fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xl"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-label="Bloqueo por PIN"
        onClick={(e) => e.stopPropagation()}
        className="glass-surface anim-sheet-enter w-full max-w-xs rounded-[32px] p-6 text-center text-white"
      >
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancelar"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white/80 hover:bg-white/22"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/25 text-rose-200">
          <Lock className="h-5 w-5" />
        </div>

        <h2 className="font-display text-lg font-bold">
          {title || (mode === 'unlock' ? 'Sección protegida' : firstPin ? 'Confirma tu PIN' : 'Crea un PIN de 4 dígitos')}
        </h2>
        <p className="mt-1 text-xs text-white/65">
          {subtitle || (mode === 'unlock' ? 'Ingresa tu código para abrir Aplicaciones.' : 'Guardado de forma cifrada (SHA-256) en tu dispositivo.')}
        </p>

        {/* PIN dots */}
        <div className="my-5 flex items-center justify-center gap-3.5">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rounded-full border transition-all ${
                i < digits.length
                  ? 'scale-110 border-white bg-white shadow-[0_0_12px_rgba(255,255,255,0.75)]'
                  : 'border-white/40 bg-transparent'
              }`}
            />
          ))}
        </div>

        {error && <p className="mb-3 text-xs font-medium text-rose-300">{error}</p>}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {keys.map((k, idx) =>
            k === '' ? (
              <div key={idx} />
            ) : k === 'del' ? (
              <button
                key={idx}
                type="button"
                onClick={() => setDigits((prev) => prev.slice(0, -1))}
                aria-label="Borrar dígito"
                className="press-spring flex h-14 items-center justify-center rounded-2xl bg-white/10 text-white hover:bg-white/20"
              >
                <Delete className="h-5 w-5" />
              </button>
            ) : (
              <button
                key={idx}
                type="button"
                onClick={() => void pushDigit(k)}
                className="press-spring flex h-14 items-center justify-center rounded-2xl bg-white/12 font-display text-xl font-semibold text-white hover:bg-white/22"
              >
                {k}
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
