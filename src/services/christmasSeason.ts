import { ProgressTipStyle } from '../types/prismatune';

export const CHRISTMAS_SEASON_LOCKED_MESSAGE =
  'El Modo Navideño solo está disponible en temporada navideña (del 1 al 25 de diciembre). Espera hasta el próximo año para volver a activarlo.';

export const CHRISTMAS_TIP_STYLES: ReadonlySet<ProgressTipStyle> = new Set([
  'house',
  'tree',
  'snowman',
  'ornament',
]);

/**
 * Devuelve true únicamente si la fecha real del dispositivo está dentro de la
 * temporada navideña: desde el 1 de diciembre hasta el 25 de diciembre inclusive.
 */
export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 0 = enero ... 11 = diciembre
  const day = date.getDate(); // 1 ... 31
  return month === 11 && day >= 1 && day <= 25;
}

/**
 * Indica si un estilo de bolita/adorno de la barra de progreso pertenece al Modo Navideño.
 */
export function isChristmasTipStyle(tip: ProgressTipStyle): boolean {
  return CHRISTMAS_TIP_STYLES.has(tip);
}

/**
 * Garantiza que fuera de temporada navideña la bolita siempre use el estilo normal ('bead').
 */
export function getSeasonSafeTipStyle(
  tip: ProgressTipStyle,
  inSeason: boolean = isChristmasSeason()
): ProgressTipStyle {
  if (!inSeason && isChristmasTipStyle(tip)) {
    return 'bead';
  }
  return tip;
}
