import React from 'react';
import { ProgressTipStyle } from '../types/prismatune';

export interface ProgressTipOption {
  id: ProgressTipStyle;
  label: string;
  description: string;
}

export const PROGRESS_TIP_OPTIONS: ProgressTipOption[] = [
  {
    id: 'bead',
    label: 'Bolita normal',
    description: 'Esfera minimalista clásica en la punta',
  },
  {
    id: 'house',
    label: 'Casita navideña',
    description: 'Cabaña nevada 3D con ventanas cálidas',
  },
  {
    id: 'tree',
    label: 'Árbol de Navidad',
    description: 'Pino 3D nevado con esferas y estrella dorada',
  },
  {
    id: 'snowman',
    label: 'Muñeco de nieve',
    description: 'Muñeco 3D con bufanda roja y sombrero',
  },
  {
    id: 'ornament',
    label: 'Esfera navideña',
    description: 'Esfera de cristal rojo 3D con broche dorado',
  },
];

interface ProgressTipOrnamentDefsProps {
  idPrefix: string;
  accentStart: string;
  accentEnd: string;
}

export const ProgressTipOrnamentDefs: React.FC<ProgressTipOrnamentDefsProps> = ({
  idPrefix,
  accentStart,
  accentEnd,
}) => (
  <>
    {/* Bolita 3D */}
    <radialGradient id={`${idPrefix}-bead`} cx="35%" cy="30%" r="70%">
      <stop offset="0%" stopColor="#ffffff" />
      <stop offset="55%" stopColor={accentStart} />
      <stop offset="100%" stopColor={accentEnd} />
    </radialGradient>

    {/* Nieve 3D con sombreado frío */}
    <radialGradient id={`${idPrefix}-snow`} cx="35%" cy="28%" r="75%">
      <stop offset="0%" stopColor="#ffffff" />
      <stop offset="60%" stopColor="#e2effa" />
      <stop offset="100%" stopColor="#94b8d8" />
    </radialGradient>

    {/* Madera cálida de cabaña */}
    <linearGradient id={`${idPrefix}-wood`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#9c5a32" />
      <stop offset="55%" stopColor="#6e3a1d" />
      <stop offset="100%" stopColor="#3d1e0d" />
    </linearGradient>

    {/* Techo nevado */}
    <linearGradient id={`${idPrefix}-roof`} x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#ffffff" />
      <stop offset="65%" stopColor="#dbeafe" />
      <stop offset="100%" stopColor="#93c5fd" />
    </linearGradient>

    {/* Ventana iluminada cálida */}
    <radialGradient id={`${idPrefix}-warm-glow`} cx="50%" cy="50%" r="60%">
      <stop offset="0%" stopColor="#fef9c3" />
      <stop offset="55%" stopColor="#fbbf24" />
      <stop offset="100%" stopColor="#d97706" />
    </radialGradient>

    {/* Pino 3D */}
    <linearGradient id={`${idPrefix}-pine`} x1="20%" y1="0%" x2="80%" y2="100%">
      <stop offset="0%" stopColor="#22c55e" />
      <stop offset="45%" stopColor="#15803d" />
      <stop offset="100%" stopColor="#064e3b" />
    </linearGradient>

    {/* Dorado metálico */}
    <linearGradient id={`${idPrefix}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#fef08a" />
      <stop offset="45%" stopColor="#f59e0b" />
      <stop offset="100%" stopColor="#92400e" />
    </linearGradient>

    {/* Esfera cristal rojo 3D */}
    <radialGradient id={`${idPrefix}-ruby`} cx="32%" cy="28%" r="72%">
      <stop offset="0%" stopColor="#fecdd3" />
      <stop offset="28%" stopColor="#f43f5e" />
      <stop offset="72%" stopColor="#be123c" />
      <stop offset="100%" stopColor="#4c0519" />
    </radialGradient>

    {/* Bufanda roja 3D */}
    <linearGradient id={`${idPrefix}-scarf`} x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stopColor="#fb7185" />
      <stop offset="50%" stopColor="#e11d48" />
      <stop offset="100%" stopColor="#881337" />
    </linearGradient>

    {/* Sombrero oscuro */}
    <linearGradient id={`${idPrefix}-hat`} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#475569" />
      <stop offset="55%" stopColor="#1e293b" />
      <stop offset="100%" stopColor="#020617" />
    </linearGradient>
  </>
);

interface ProgressTipOrnamentArtProps {
  tipStyle: ProgressTipStyle;
  idPrefix: string;
  isDragging?: boolean;
  disabled?: boolean;
}

export const ProgressTipOrnamentArt: React.FC<ProgressTipOrnamentArtProps> = ({
  tipStyle,
  idPrefix,
  isDragging = false,
  disabled = false,
}) => {
  if (tipStyle === 'bead') {
    const r = isDragging ? 6.4 : 5.2;
    return (
      <g opacity={disabled ? 0.55 : 1}>
        <circle cx={0} cy={0} r={r + 3.2} fill={`url(#${idPrefix}-bead)`} opacity={0.34} />
        <circle
          cx={0}
          cy={0}
          r={r}
          fill={`url(#${idPrefix}-bead)`}
          stroke="#ffffff"
          strokeWidth={1.5}
          style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.6))' }}
        />
        <circle cx={0} cy={0} r={r - 1.1} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={0.5} />
        <ellipse cx={-r * 0.32} cy={-r * 0.36} rx={r * 0.34} ry={r * 0.21} fill="#ffffff" opacity={0.92} />
        <circle cx={r * 0.28} cy={r * 0.32} r={r * 0.14} fill="#ffffff" opacity={0.48} />
      </g>
    );
  }

  if (tipStyle === 'house') {
    return (
      <g
        style={{ filter: 'drop-shadow(0 2.5px 3.5px rgba(0,0,0,0.72))' }}
        opacity={disabled ? 0.65 : 1}
      >
        {/* Chimenea de piedra con nieve y humo sutil */}
        <rect x={3.8} y={-10.6} width={3.3} height={5.4} rx={0.6} fill="#64748b" stroke="#334155" strokeWidth={0.5} />
        <line x1={3.9} y1={-8.4} x2={7.0} y2={-8.4} stroke="#334155" strokeWidth={0.35} />
        <ellipse cx={5.45} cy={-10.7} rx={2.1} ry={0.95} fill="#ffffff" />
        <circle cx={5.8} cy={-12.6} r={1.15} fill="#f1f5f9" opacity={0.6} />
        <circle cx={6.7} cy={-14.2} r={0.9} fill="#f1f5f9" opacity={0.38} />

        {/* Cuerpo de cabaña en madera con veta sutil */}
        <rect
          x={-7.6}
          y={-2.5}
          width={15.2}
          height={11.1}
          rx={1.4}
          fill={`url(#${idPrefix}-wood)`}
          stroke="#271206"
          strokeWidth={0.6}
        />
        <line x1={-7.4} y1={0} x2={7.4} y2={0} stroke="#3d1e0d" strokeWidth={0.35} opacity={0.65} />
        <line x1={-7.4} y1={5.5} x2={7.4} y2={5.5} stroke="#3d1e0d" strokeWidth={0.35} opacity={0.65} />

        {/* Sombra bajo el alero */}
        <polygon points="-8,-2.5 0,-7.8 8,-2.5" fill="#1e0f05" opacity={0.48} />

        {/* Techo a dos aguas cubierto de nieve esculpida */}
        <path
          d="M -10.2 -1.6 L 0 -11 L 10.2 -1.6 C 9.3 -0.1 7.5 -0.6 6.2 -1.6 L 0 -7.2 L -6.2 -1.6 C -7.5 -0.6 -9.3 -0.1 -10.2 -1.6 Z"
          fill={`url(#${idPrefix}-roof)`}
          stroke="#bae6fd"
          strokeWidth={0.55}
        />
        <path d="M -9.2 -2 L 0 -10.2 L 9.2 -2" fill="none" stroke="#ffffff" strokeWidth={0.6} opacity={0.85} />

        {/* Puerta cálida con coronita navideña */}
        <rect x={-1.8} y={2.2} width={3.6} height={6.3} rx={0.9} fill="#451a03" stroke="#92400e" strokeWidth={0.45} />
        <circle cx={0} cy={4.4} r={1.2} fill="none" stroke="#16a34a" strokeWidth={0.95} />
        <circle cx={0} cy={5.4} r={0.45} fill="#ef4444" />

        {/* Ventanas con luz cálida interior y reflejo sobre la nieve */}
        <ellipse cx={-4.45} cy={7.8} rx={2.4} ry={0.8} fill="#fbbf24" opacity={0.28} />
        <ellipse cx={4.45} cy={7.8} rx={2.4} ry={0.8} fill="#fbbf24" opacity={0.28} />

        <rect x={-6} y={0.8} width={3.1} height={3.1} rx={0.5} fill={`url(#${idPrefix}-warm-glow)`} stroke="#451a03" strokeWidth={0.45} />
        <line x1={-4.45} y1={0.8} x2={-4.45} y2={3.9} stroke="#78350f" strokeWidth={0.4} />
        <line x1={-6} y1={2.35} x2={-2.9} y2={2.35} stroke="#78350f" strokeWidth={0.4} />

        <rect x={2.9} y={0.8} width={3.1} height={3.1} rx={0.5} fill={`url(#${idPrefix}-warm-glow)`} stroke="#451a03" strokeWidth={0.45} />
        <line x1={4.45} y1={0.8} x2={4.45} y2={3.9} stroke="#78350f" strokeWidth={0.4} />
        <line x1={2.9} y1={2.35} x2={6} y2={2.35} stroke="#78350f" strokeWidth={0.4} />

        {/* Base de nieve suave */}
        <ellipse cx={0} cy={8.9} rx={9.4} ry={1.75} fill={`url(#${idPrefix}-snow)`} />
      </g>
    );
  }

  if (tipStyle === 'tree') {
    return (
      <g
        style={{ filter: 'drop-shadow(0 2.5px 3.5px rgba(0,0,0,0.72))' }}
        opacity={disabled ? 0.65 : 1}
      >
        {/* Montículo nevado y tronco */}
        <ellipse cx={0} cy={9.8} rx={7.8} ry={1.7} fill={`url(#${idPrefix}-snow)`} />
        <rect x={-1.6} y={6.2} width={3.2} height={3.6} rx={0.6} fill={`url(#${idPrefix}-wood)`} stroke="#271206" strokeWidth={0.4} />

        {/* Nivel inferior del pino */}
        <path
          d="M -9 6.6 Q 0 5.4 9 6.6 L 0 -1.4 Z"
          fill={`url(#${idPrefix}-pine)`}
          stroke="#064e3b"
          strokeWidth={0.45}
        />
        <path d="M -8 6 Q -4 4.8 -2 5.4 Q 2 4.6 4.5 5.4 L 7.8 6" fill="none" stroke="#f0f9ff" strokeWidth={0.95} strokeLinecap="round" opacity={0.9} />

        {/* Nivel medio */}
        <path
          d="M -7.2 2.2 Q 0 1 7.2 2.2 L 0 -5.2 Z"
          fill={`url(#${idPrefix}-pine)`}
          stroke="#064e3b"
          strokeWidth={0.45}
        />
        <path d="M -5.8 1.6 Q -2 0.7 1 1.4 Q 3.5 0.9 5.8 1.7" fill="none" stroke="#f0f9ff" strokeWidth={0.9} strokeLinecap="round" opacity={0.9} />

        {/* Nivel superior */}
        <path
          d="M -5 -2.1 Q 0 -3 5 -2.1 L 0 -9.2 Z"
          fill={`url(#${idPrefix}-pine)`}
          stroke="#064e3b"
          strokeWidth={0.45}
        />
        <path d="M -3.5 -2.7 Q 0 -3.4 3.5 -2.7" fill="none" stroke="#f0f9ff" strokeWidth={0.75} strokeLinecap="round" opacity={0.85} />

        {/* Guirnalda dorada y esferas 3D con brillo especular */}
        <path d="M -4.2 -1 Q 0 1.2 4.5 -0.4" fill="none" stroke={`url(#${idPrefix}-gold)`} strokeWidth={0.8} strokeLinecap="round" />
        <path d="M -6.4 3.4 Q 0 5.6 6.6 3.7" fill="none" stroke={`url(#${idPrefix}-gold)`} strokeWidth={0.8} strokeLinecap="round" />

        <circle cx={-2.8} cy={3.4} r={1.3} fill={`url(#${idPrefix}-ruby)`} />
        <circle cx={-3.15} cy={3.05} r={0.4} fill="#ffffff" opacity={0.8} />
        <circle cx={3.1} cy={4.1} r={1.3} fill={`url(#${idPrefix}-gold)`} />
        <circle cx={2.75} cy={3.75} r={0.4} fill="#ffffff" opacity={0.8} />
        <circle cx={1.6} cy={0.2} r={1.2} fill={`url(#${idPrefix}-ruby)`} />
        <circle cx={1.3} cy={-0.1} r={0.35} fill="#ffffff" opacity={0.8} />
        <circle cx={-1.8} cy={-3.1} r={1.05} fill="#38bdf8" />
        <circle cx={-2.05} cy={-3.35} r={0.32} fill="#ffffff" opacity={0.85} />

        {/* Estrella dorada luminosa en la punta */}
        <circle cx={0} cy={-10.3} r={4.1} fill="#fde047" opacity={0.42} />
        <polygon
          points="0,-13 0.85,-10.9 3.1,-10.7 1.35,-9.3 1.9,-7.1 0,-8.35 -1.9,-7.1 -1.35,-9.3 -3.1,-10.7 -0.85,-10.9"
          fill={`url(#${idPrefix}-gold)`}
          stroke="#fef9c3"
          strokeWidth={0.45}
        />
      </g>
    );
  }

  if (tipStyle === 'snowman') {
    return (
      <g
        style={{ filter: 'drop-shadow(0 2.5px 3.5px rgba(0,0,0,0.72))' }}
        opacity={disabled ? 0.65 : 1}
      >
        {/* Brazos de ramita */}
        <path d="M -5 1 L -9.2 -2 M -7.6 -0.9 L -9.3 0.2" stroke="#5c3317" strokeWidth={1.05} strokeLinecap="round" />
        <path d="M 5 1 L 9.2 -2 M 7.6 -0.9 L 9.3 0.2" stroke="#5c3317" strokeWidth={1.05} strokeLinecap="round" />

        {/* Cuerpo inferior de nieve 3D con brillo suave */}
        <circle cx={0} cy={4.6} r={6.1} fill={`url(#${idPrefix}-snow)`} stroke="#bae6fd" strokeWidth={0.55} />
        <ellipse cx={-2.2} cy={2.8} rx={1.6} ry={0.95} transform="rotate(-25 -2.2 2.8)" fill="#ffffff" opacity={0.7} />

        {/* Botones de carbón con pequeño reflejo */}
        <circle cx={0} cy={2.6} r={0.8} fill="#0f172a" />
        <circle cx={-0.25} cy={2.35} r={0.22} fill="#94a3b8" opacity={0.8} />
        <circle cx={0} cy={5.1} r={0.8} fill="#0f172a" />
        <circle cx={-0.25} cy={4.85} r={0.22} fill="#94a3b8" opacity={0.8} />
        <circle cx={0} cy={7.6} r={0.8} fill="#0f172a" />
        <circle cx={-0.25} cy={7.35} r={0.22} fill="#94a3b8" opacity={0.8} />

        {/* Bufanda roja 3D con extremo suelto */}
        <path d="M 2.2 -0.6 L 5.6 3.8 L 3.3 4.6 L 0.5 0.6 Z" fill={`url(#${idPrefix}-scarf)`} stroke="#881337" strokeWidth={0.35} />
        <rect x={-4.6} y={-1.8} width={9.2} height={2.5} rx={1.2} fill={`url(#${idPrefix}-scarf)`} stroke="#881337" strokeWidth={0.35} />

        {/* Cabeza de nieve 3D */}
        <circle cx={0} cy={-4.6} r={4.4} fill={`url(#${idPrefix}-snow)`} stroke="#bae6fd" strokeWidth={0.5} />
        <ellipse cx={-1.6} cy={-6.2} rx={1.2} ry={0.7} transform="rotate(-25 -1.6 -6.2)" fill="#ffffff" opacity={0.75} />

        {/* Ojos y nariz de zanahoria 3D */}
        <circle cx={-1.5} cy={-5.5} r={0.68} fill="#0f172a" />
        <circle cx={-1.7} cy={-5.7} r={0.2} fill="#ffffff" opacity={0.9} />
        <circle cx={1.5} cy={-5.5} r={0.68} fill="#0f172a" />
        <circle cx={1.3} cy={-5.7} r={0.2} fill="#ffffff" opacity={0.9} />
        <polygon points="0,-4.6 4.2,-3.7 0,-3.15" fill="#f97316" stroke="#c2410c" strokeWidth={0.35} />

        {/* Sombrero de copa con cinta roja */}
        <g transform="rotate(-7 0 -8)">
          <rect x={-5.2} y={-8.8} width={10.4} height={1.5} rx={0.75} fill={`url(#${idPrefix}-hat)`} stroke="#64748b" strokeWidth={0.3} />
          <rect x={-3.4} y={-13.2} width={6.8} height={4.6} rx={0.8} fill={`url(#${idPrefix}-hat)`} stroke="#64748b" strokeWidth={0.3} />
          <rect x={-3.4} y={-9.9} width={6.8} height={1.2} fill="#e11d48" />
          <circle cx={2.4} cy={-9.5} r={0.7} fill="#fbbf24" />
        </g>
      </g>
    );
  }

  // 'ornament' — Esfera navideña de cristal rojo 3D
  return (
    <g
      style={{ filter: 'drop-shadow(0 2.5px 3.5px rgba(0,0,0,0.72))' }}
      opacity={disabled ? 0.65 : 1}
    >
      {/* Halo vítreo detrás de la esfera */}
      <circle cx={0} cy={0.4} r={10} fill="#f43f5e" opacity={0.24} />

      {/* Aro y casquillo metálico dorado */}
      <circle cx={0} cy={-10.8} r={1.8} fill="none" stroke={`url(#${idPrefix}-gold)`} strokeWidth={1.15} />
      <rect x={-2.6} y={-9.4} width={5.2} height={2.8} rx={0.7} fill={`url(#${idPrefix}-gold)`} stroke="#78350f" strokeWidth={0.45} />

      {/* Esfera roja de cristal 3D */}
      <circle
        cx={0}
        cy={0.4}
        r={8.4}
        fill={`url(#${idPrefix}-ruby)`}
        stroke="#ffe4e6"
        strokeOpacity={0.55}
        strokeWidth={0.75}
      />

      {/* Banda decorativa dorada */}
      <path
        d="M -7.9 0.2 Q 0 3 7.9 0.2"
        fill="none"
        stroke={`url(#${idPrefix}-gold)`}
        strokeWidth={1.35}
        opacity={0.95}
      />
      <path
        d="M -7.4 -1.8 Q 0 1 7.4 -1.8"
        fill="none"
        stroke={`url(#${idPrefix}-gold)`}
        strokeWidth={0.75}
        strokeDasharray="1.4 1.6"
        opacity={0.9}
      />

      {/* Destello estrella central y doble reflejo vítreo */}
      <polygon
        points="0,-1.8 0.5,-0.5 1.8,0 0.5,0.5 0,1.8 -0.5,0.5 -1.8,0 -0.5,-0.5"
        fill="#fef9c3"
        opacity={0.95}
      />
      <ellipse
        cx={-3.1}
        cy={-3.5}
        rx={2.7}
        ry={1.35}
        transform="rotate(-32 -3.1 -3.5)"
        fill="#ffffff"
        opacity={0.82}
      />
      <ellipse
        cx={3.4}
        cy={4.6}
        rx={1.5}
        ry={0.65}
        transform="rotate(-32 3.4 4.6)"
        fill="#fda4af"
        opacity={0.52}
      />
    </g>
  );
};
