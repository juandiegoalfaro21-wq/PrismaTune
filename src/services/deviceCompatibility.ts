export type DeviceBrand = 'Samsung' | 'HONOR' | 'iPhone';

export interface CompatibleDevice {
  brand: DeviceBrand;
  year: string;
  model: string;
  method: 'APK + Web/PWA' | 'Web/PWA (Safari iOS)';
  note?: string;
}

export interface DetectedDeviceProfile {
  os: 'Android' | 'iOS' | 'Escritorio';
  browser: string;
  isLowEnd: boolean;
  isFoldableOrWide: boolean;
  screenInfo: string;
  cores: number | null;
  memoryGb: number | null;
  installTip: string;
}

export const SAMSUNG_DEVICES: CompatibleDevice[] = [
  // 2020
  ...[
    'Samsung Galaxy S20',
    'Samsung Galaxy S20 5G',
    'Samsung Galaxy S20+',
    'Samsung Galaxy S20+ 5G',
    'Samsung Galaxy S20 Ultra',
    'Samsung Galaxy S20 Ultra 5G',
    'Samsung Galaxy S20 FE',
    'Samsung Galaxy S20 FE 5G',
    'Samsung Galaxy Note20',
    'Samsung Galaxy Note20 5G',
    'Samsung Galaxy Note20 Ultra',
    'Samsung Galaxy Note20 Ultra 5G',
    'Samsung Galaxy Z Flip',
    'Samsung Galaxy Z Flip 5G',
    'Samsung Galaxy Z Fold2 5G',
    'Samsung Galaxy A01',
    'Samsung Galaxy A01 Core',
    'Samsung Galaxy A11',
    'Samsung Galaxy A21',
    'Samsung Galaxy A21s',
    'Samsung Galaxy A31',
    'Samsung Galaxy A41',
    'Samsung Galaxy A51',
    'Samsung Galaxy A51 5G',
    'Samsung Galaxy A71',
    'Samsung Galaxy A71 5G',
    'Samsung Galaxy M01',
    'Samsung Galaxy M01 Core',
    'Samsung Galaxy M11',
    'Samsung Galaxy M21',
    'Samsung Galaxy M31',
    'Samsung Galaxy M31s',
    'Samsung Galaxy M51',
    'Samsung Galaxy F41',
  ].map((model) => ({
    brand: 'Samsung' as const,
    year: '2020',
    model,
    method: 'APK + Web/PWA' as const,
    note: model.includes('Core')
      ? 'Modo Ligero recomendado (baja RAM)'
      : model.includes('Fold') || model.includes('Flip')
      ? 'Adaptable a pantalla plegable'
      : undefined,
  })),
  // 2021
  ...[
    'Samsung Galaxy S21',
    'Samsung Galaxy S21+',
    'Samsung Galaxy S21 Ultra',
    'Samsung Galaxy Z Fold3 5G',
    'Samsung Galaxy Z Flip3 5G',
    'Samsung Galaxy A02',
    'Samsung Galaxy A02s',
    'Samsung Galaxy A03 Core',
    'Samsung Galaxy A03',
    'Samsung Galaxy A12',
    'Samsung Galaxy A22',
    'Samsung Galaxy A22 5G',
    'Samsung Galaxy A32',
    'Samsung Galaxy A32 5G',
    'Samsung Galaxy A42 5G',
    'Samsung Galaxy A52',
    'Samsung Galaxy A52 5G',
    'Samsung Galaxy A52s 5G',
    'Samsung Galaxy A72',
    'Samsung Galaxy M02',
    'Samsung Galaxy M02s',
    'Samsung Galaxy M12',
    'Samsung Galaxy M22',
    'Samsung Galaxy M32',
    'Samsung Galaxy M32 5G',
    'Samsung Galaxy M42 5G',
    'Samsung Galaxy M52 5G',
    'Samsung Galaxy F02s',
    'Samsung Galaxy F12',
    'Samsung Galaxy F22',
    'Samsung Galaxy F42 5G',
    'Samsung Galaxy F62',
  ].map((model) => ({
    brand: 'Samsung' as const,
    year: '2021',
    model,
    method: 'APK + Web/PWA' as const,
    note: model.includes('Core')
      ? 'Modo Ligero recomendado (baja RAM)'
      : model.includes('Fold') || model.includes('Flip')
      ? 'Adaptable a pantalla plegable'
      : undefined,
  })),
  // 2022
  ...[
    'Samsung Galaxy S21 FE 5G',
    'Samsung Galaxy S22',
    'Samsung Galaxy S22+',
    'Samsung Galaxy S22 Ultra',
    'Samsung Galaxy Z Fold4',
    'Samsung Galaxy Z Flip4',
    'Samsung Galaxy A03s',
    'Samsung Galaxy A04',
    'Samsung Galaxy A04e',
    'Samsung Galaxy A04s',
    'Samsung Galaxy A13',
    'Samsung Galaxy A13 5G',
    'Samsung Galaxy A23',
    'Samsung Galaxy A23 5G',
    'Samsung Galaxy A33 5G',
    'Samsung Galaxy A53 5G',
    'Samsung Galaxy A73 5G',
    'Samsung Galaxy M13',
    'Samsung Galaxy M13 5G',
    'Samsung Galaxy M23 5G',
    'Samsung Galaxy M33 5G',
    'Samsung Galaxy M53 5G',
    'Samsung Galaxy M62',
    'Samsung Galaxy F13',
    'Samsung Galaxy F23 5G',
  ].map((model) => ({
    brand: 'Samsung' as const,
    year: '2022',
    model,
    method: 'APK + Web/PWA' as const,
    note:
      model.includes('Fold') || model.includes('Flip')
        ? 'Adaptable a pantalla plegable'
        : undefined,
  })),
  // 2023
  ...[
    'Samsung Galaxy S23',
    'Samsung Galaxy S23+',
    'Samsung Galaxy S23 Ultra',
    'Samsung Galaxy S23 FE',
    'Samsung Galaxy Z Fold5',
    'Samsung Galaxy Z Flip5',
    'Samsung Galaxy A05',
    'Samsung Galaxy A05s',
    'Samsung Galaxy A14',
    'Samsung Galaxy A14 5G',
    'Samsung Galaxy A15',
    'Samsung Galaxy A15 5G',
    'Samsung Galaxy A24',
    'Samsung Galaxy A25 5G',
    'Samsung Galaxy A34 5G',
    'Samsung Galaxy A54 5G',
    'Samsung Galaxy M14 5G',
    'Samsung Galaxy M34 5G',
    'Samsung Galaxy M44 5G',
    'Samsung Galaxy M54 5G',
    'Samsung Galaxy F04',
    'Samsung Galaxy F14 5G',
    'Samsung Galaxy F34 5G',
    'Samsung Galaxy F54 5G',
  ].map((model) => ({
    brand: 'Samsung' as const,
    year: '2023',
    model,
    method: 'APK + Web/PWA' as const,
    note:
      model.includes('Fold') || model.includes('Flip')
        ? 'Adaptable a pantalla plegable'
        : undefined,
  })),
  // 2024
  ...[
    'Samsung Galaxy S24',
    'Samsung Galaxy S24+',
    'Samsung Galaxy S24 Ultra',
    'Samsung Galaxy S24 FE',
    'Samsung Galaxy Z Fold6',
    'Samsung Galaxy Z Flip6',
    'Samsung Galaxy A06',
    'Samsung Galaxy A16',
    'Samsung Galaxy A16 5G',
    'Samsung Galaxy A35 5G',
    'Samsung Galaxy A55 5G',
    'Samsung Galaxy M05',
    'Samsung Galaxy M15 5G',
    'Samsung Galaxy M35 5G',
    'Samsung Galaxy M55 5G',
    'Samsung Galaxy M55s 5G',
    'Samsung Galaxy F05',
    'Samsung Galaxy F14 4G',
    'Samsung Galaxy F15 5G',
    'Samsung Galaxy F55 5G',
    'Samsung Galaxy C55',
  ].map((model) => ({
    brand: 'Samsung' as const,
    year: '2024',
    model,
    method: 'APK + Web/PWA' as const,
    note:
      model.includes('Fold') || model.includes('Flip')
        ? 'Adaptable a pantalla plegable'
        : undefined,
  })),
  // 2025
  ...[
    'Samsung Galaxy S25',
    'Samsung Galaxy S25+',
    'Samsung Galaxy S25 Ultra',
    'Samsung Galaxy S25 Edge',
    'Samsung Galaxy S25 FE',
    'Samsung Galaxy Z Fold7',
    'Samsung Galaxy Z Flip7',
    'Samsung Galaxy Z Flip7 FE',
    'Samsung Galaxy A07',
    'Samsung Galaxy A17',
    'Samsung Galaxy A17 5G',
    'Samsung Galaxy A26 5G',
    'Samsung Galaxy A36 5G',
    'Samsung Galaxy A56 5G',
  ].map((model) => ({
    brand: 'Samsung' as const,
    year: '2025',
    model,
    method: 'APK + Web/PWA' as const,
    note:
      model.includes('Fold') || model.includes('Flip')
        ? 'Adaptable a pantalla plegable'
        : undefined,
  })),
  // 2026
  ...[
    'Samsung Galaxy S26',
    'Samsung Galaxy S26+',
    'Samsung Galaxy S26 Ultra',
    'Samsung Galaxy S26 FE',
  ].map((model) => ({
    brand: 'Samsung' as const,
    year: '2026',
    model,
    method: 'APK + Web/PWA' as const,
  })),
];

export const HONOR_DEVICES: CompatibleDevice[] = [
  'HONOR View30',
  'HONOR View30 Pro',
  'HONOR 30',
  'HONOR 30 Pro',
  'HONOR 30 Pro+',
  'HONOR 30S',
  'HONOR 30 Lite',
  'HONOR X10',
  'HONOR X10 Max',
  'HONOR Play4',
  'HONOR Play4 Pro',
  'HONOR 9A',
  'HONOR 9C',
  'HONOR 9S',
  'HONOR 10X Lite',
  'HONOR V40',
  'HONOR 50',
  'HONOR 50 Pro',
  'HONOR 50 SE',
  'HONOR 60',
  'HONOR 60 Pro',
  'HONOR X20',
  'HONOR X20 SE',
  'HONOR X30',
  'HONOR X30i',
  'HONOR Magic3',
  'HONOR Magic3 Pro',
  'HONOR Magic3 Pro+',
  'HONOR Magic V',
  'HONOR 70',
  'HONOR 70 Pro',
  'HONOR 70 Pro+',
  'HONOR X6',
  'HONOR X7',
  'HONOR X8',
  'HONOR X9',
  'HONOR X40',
  'HONOR X40 GT',
  'HONOR Magic4',
  'HONOR Magic4 Pro',
  'HONOR Magic4 Ultimate',
  'HONOR Magic Vs',
  'HONOR 80',
  'HONOR 80 Pro',
  'HONOR 80 SE',
  'HONOR 80 GT',
  'HONOR 90',
  'HONOR 90 Pro',
  'HONOR 90 Lite',
  'HONOR X5',
  'HONOR X6a',
  'HONOR X7a',
  'HONOR X8a',
  'HONOR X9a',
  'HONOR Magic5',
  'HONOR Magic5 Pro',
  'HONOR Magic5 Ultimate',
  'HONOR Magic Vs2',
  'HONOR Magic V2',
  'HONOR 100',
  'HONOR 100 Pro',
  'HONOR 200',
  'HONOR 200 Pro',
  'HONOR 200 Lite',
  'HONOR 200 Smart',
  'HONOR Magic6',
  'HONOR Magic6 Pro',
  'HONOR Magic6 Ultimate',
  'HONOR Magic V3',
  'HONOR Magic7',
  'HONOR Magic7 Pro',
  'HONOR Magic7 RSR Porsche Design',
  'HONOR 300',
  'HONOR 300 Pro',
  'HONOR 300 Ultra',
  'HONOR X5b',
  'HONOR X6b',
  'HONOR X7b',
  'HONOR X8b',
  'HONOR X9b',
  'HONOR X9c',
  'HONOR Magic V5',
  'HONOR Magic7 Lite',
  'HONOR 400',
  'HONOR 400 Pro',
  'HONOR 400 Lite',
  'HONOR X6c',
  'HONOR X7c',
  'HONOR X8c',
  'HONOR X9c Smart',
  'HONOR Magic8',
  'HONOR Magic8 Pro',
].map((model) => ({
  brand: 'HONOR' as const,
  year: '2020–2026',
  model,
  method: 'APK + Web/PWA' as const,
  note:
    model.includes('Magic V')
      ? 'Adaptable a pantalla plegable'
      : model === 'HONOR 9S' || model === 'HONOR X5'
      ? 'Modo Ligero recomendado'
      : undefined,
}));

export const IPHONE_DEVICES: CompatibleDevice[] = [
  { year: '2020', models: ['iPhone SE (segunda generación)', 'iPhone 12 mini', 'iPhone 12', 'iPhone 12 Pro', 'iPhone 12 Pro Max'] },
  { year: '2021', models: ['iPhone 13 mini', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max'] },
  { year: '2022', models: ['iPhone SE (tercera generación)', 'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max'] },
  { year: '2023', models: ['iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max'] },
  { year: '2024', models: ['iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max'] },
  { year: '2025', models: ['iPhone 16e', 'iPhone 17', 'iPhone 17 Pro', 'iPhone 17 Pro Max', 'iPhone Air'] },
].flatMap(({ year, models }) =>
  models.map((model) => ({
    brand: 'iPhone' as const,
    year,
    model,
    method: 'Web/PWA (Safari iOS)' as const,
    note:
      model.includes('Pro') || model.includes('15') || model.includes('16') || model.includes('17') || model.includes('Air')
        ? 'Dynamic Island y Safe Area optimizados'
        : 'Notch / pantalla compacta optimizada',
  }))
);

export const ALL_COMPATIBLE_DEVICES: CompatibleDevice[] = [
  ...SAMSUNG_DEVICES,
  ...HONOR_DEVICES,
  ...IPHONE_DEVICES,
];

export function detectCurrentDeviceProfile(): DetectedDeviceProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      os: 'Escritorio',
      browser: 'Navegador',
      isLowEnd: false,
      isFoldableOrWide: false,
      screenInfo: '—',
      cores: null,
      memoryGb: null,
      installTip: 'Compatible en Android (APK/PWA) y iPhone (Safari PWA).',
    };
  }

  const ua = navigator.userAgent || '';
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const os: DetectedDeviceProfile['os'] = isIOS
    ? 'iOS'
    : isAndroid
    ? 'Android'
    : 'Escritorio';

  let browser = 'WebView / Navegador';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  const nav = navigator as Navigator & { deviceMemory?: number };
  const memoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null;
  const isLowEnd =
    (memoryGb !== null && memoryGb <= 2) || (cores !== null && cores <= 4 && isAndroid);

  const w = window.innerWidth || 0;
  const h = window.innerHeight || 0;
  const isFoldableOrWide = w >= 600 && h >= 500;

  const installTip = isIOS
    ? 'En iPhone: abre en Safari → Compartir → Agregar a pantalla de inicio.'
    : isAndroid
    ? 'En Android (Samsung/HONOR): descarga el APK desde /apk o instala la PWA.'
    : 'En Android usa /apk; en iPhone usa Safari → Agregar a pantalla de inicio.';

  return {
    os,
    browser,
    isLowEnd,
    isFoldableOrWide,
    screenInfo: `${w}×${h}px`,
    cores,
    memoryGb,
    installTip,
  };
}
