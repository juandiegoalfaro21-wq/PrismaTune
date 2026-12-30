import { BluetoothDevice } from '../types/prismatune';

interface WebBluetoothGattCharacteristic {
  value?: DataView;
  readValue: () => Promise<DataView>;
  startNotifications: () => Promise<WebBluetoothGattCharacteristic>;
  addEventListener: (type: string, listener: (ev: Event) => void) => void;
}

interface WebBluetoothGattService {
  getCharacteristic: (uuid: string | number) => Promise<WebBluetoothGattCharacteristic>;
}

interface WebBluetoothRemoteGATTServer {
  connected: boolean;
  connect: () => Promise<WebBluetoothRemoteGATTServer>;
  disconnect: () => void;
  getPrimaryService: (uuid: string | number) => Promise<WebBluetoothGattService>;
}

interface WebBluetoothNativeDevice {
  id: string;
  name?: string;
  gatt?: WebBluetoothRemoteGATTServer;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

interface NavigatorWithBluetooth {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices?: boolean;
      filters?: Array<Record<string, unknown>>;
      optionalServices?: Array<string | number>;
    }) => Promise<WebBluetoothNativeDevice>;
    getDevices?: () => Promise<WebBluetoothNativeDevice[]>;
    getAvailability?: () => Promise<boolean>;
  };
}

interface MediaDevicesWithSelectOutput extends MediaDevices {
  selectAudioOutput?: (options?: { deviceId?: string }) => Promise<MediaDeviceInfo>;
}

export interface BluetoothCapabilities {
  hasWebBluetooth: boolean;
  hasGetDevices: boolean;
  hasMediaDevices: boolean;
  hasSelectAudioOutput: boolean;
  isSecureContext: boolean;
}

export function getBluetoothCapabilities(): BluetoothCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      hasWebBluetooth: false,
      hasGetDevices: false,
      hasMediaDevices: false,
      hasSelectAudioOutput: false,
      isSecureContext: false,
    };
  }
  const navBt = (navigator as unknown as NavigatorWithBluetooth).bluetooth;
  const mediaDev = navigator.mediaDevices as MediaDevicesWithSelectOutput | undefined;
  return {
    hasWebBluetooth: Boolean(navBt && typeof navBt.requestDevice === 'function'),
    hasGetDevices: Boolean(navBt && typeof navBt.getDevices === 'function'),
    hasMediaDevices: Boolean(mediaDev && typeof mediaDev.enumerateDevices === 'function'),
    hasSelectAudioOutput: Boolean(mediaDev && typeof mediaDev.selectAudioOutput === 'function'),
    isSecureContext: Boolean(window.isSecureContext),
  };
}

export async function checkBluetoothAdapterAvailable(): Promise<boolean | null> {
  try {
    const navBt = (navigator as unknown as NavigatorWithBluetooth).bluetooth;
    if (navBt && typeof navBt.getAvailability === 'function') {
      return await navBt.getAvailability();
    }
    return null;
  } catch {
    return null;
  }
}

export function inferDeviceTypeFromName(
  name: string
): BluetoothDevice['type'] {
  const lower = name.toLowerCase();
  if (/buds|pods|earbud|tws|freebuds|galaxy buds|airpods|wf-|beats fit|jabra/i.test(lower)) {
    return 'earbuds';
  }
  if (/headphone|headset|audífono|auricular|wh-|qc|momentum|xm\d|tune|studio|hd\s?\d|arctis|kraken|bose/i.test(lower)) {
    return 'headphones';
  }
  if (/speaker|soundlink|flip|charge|boom|pill|homepod|echo|sonos|marshall|bocina|altavoz|parlante|built-in|default|predeterminado|sistema|system|internal|interno|output|salida|phone|tel[eé]fono|tablet/i.test(lower)) {
    return 'speaker';
  }
  if (/car|auto|sync|carplay|uconnect|kia|toyota|ford|bmw|audi|mazda/i.test(lower)) {
    return 'car';
  }
  return 'headphones';
}

const liveBleHandles = new Map<string, WebBluetoothNativeDevice>();
const boundBatteryListeners = new Set<string>();
const boundDisconnectListeners = new Set<string>();

type BatteryUpdateCallback = (bleDeviceId: string, battery: number) => void;
type DisconnectCallback = (bleDeviceId: string) => void;

let onBatteryUpdateCb: BatteryUpdateCallback | null = null;
let onDisconnectCb: DisconnectCallback | null = null;

export function registerBluetoothCallbacks(
  onBattery: BatteryUpdateCallback,
  onDisconnect: DisconnectCallback
) {
  onBatteryUpdateCb = onBattery;
  onDisconnectCb = onDisconnect;
}

function attachDisconnectListener(nativeDev: WebBluetoothNativeDevice) {
  if (boundDisconnectListeners.has(nativeDev.id)) return;
  boundDisconnectListeners.add(nativeDev.id);
  nativeDev.addEventListener('gattserverdisconnected', () => {
    onDisconnectCb?.(nativeDev.id);
  });
}

async function readRealBleMetadata(
  nativeDev: WebBluetoothNativeDevice
): Promise<{ connected: boolean; battery: number | null; manufacturer?: string }> {
  if (!nativeDev.gatt) {
    return { connected: false, battery: null };
  }

  let server: WebBluetoothRemoteGATTServer | null = null;
  try {
    server = nativeDev.gatt.connected ? nativeDev.gatt : await nativeDev.gatt.connect();
  } catch {
    return { connected: false, battery: null };
  }

  let battery: number | null = null;
  let manufacturer: string | undefined;

  try {
    const batService = await server.getPrimaryService('battery_service');
    const batChar = await batService.getCharacteristic('battery_level');
    const val = await batChar.readValue();
    const pct = val.getUint8(0);
    if (pct >= 0 && pct <= 100) {
      battery = pct;
    }

    if (!boundBatteryListeners.has(nativeDev.id)) {
      boundBatteryListeners.add(nativeDev.id);
      try {
        await batChar.startNotifications();
        batChar.addEventListener('characteristicvaluechanged', (ev: Event) => {
          const target = ev.target as unknown as WebBluetoothGattCharacteristic | null;
          const nextPct = target?.value?.getUint8(0);
          if (typeof nextPct === 'number' && nextPct >= 0 && nextPct <= 100) {
            onBatteryUpdateCb?.(nativeDev.id, nextPct);
          }
        });
      } catch {
        // Algunos dispositivos permiten lectura única sin notificaciones
      }
    }
  } catch {
    // El dispositivo real no expone Battery Service BLE (0x180F)
  }

  try {
    const infoService = await server.getPrimaryService('device_information');
    const mfgChar = await infoService.getCharacteristic('manufacturer_name_string');
    const mfgVal = await mfgChar.readValue();
    const decoded = new TextDecoder().decode(mfgVal.buffer).replace(/\0/g, '').trim();
    if (decoded) manufacturer = decoded;
  } catch {
    // Opcional
  }

  return {
    connected: Boolean(server.connected),
    battery,
    manufacturer,
  };
}

export interface ScanBleResult {
  device?: BluetoothDevice;
  error?: string;
  cancelled?: boolean;
}

/**
 * Abre el selector nativo de Bluetooth del navegador para escanear, emparejar
 * y conectar dispositivos Bluetooth reales cercanos.
 */
export async function requestRealBluetoothDevice(): Promise<ScanBleResult> {
  const navBt = (navigator as unknown as NavigatorWithBluetooth).bluetooth;
  if (!navBt || typeof navBt.requestDevice !== 'function') {
    return {
      error:
        'Web Bluetooth no está disponible en este navegador o fue restringido por el visor. Usa Chrome/Edge/Android en HTTPS o detecta tus audífonos desde "Salidas de audio del sistema".',
    };
  }

  try {
    const nativeDev = await navBt.requestDevice({
      acceptAllDevices: true,
      optionalServices: ['battery_service', 'device_information', 'generic_access'],
    });

    liveBleHandles.set(nativeDev.id, nativeDev);
    attachDisconnectListener(nativeDev);

    const realMeta = await readRealBleMetadata(nativeDev);
    const realName = nativeDev.name?.trim() || `Dispositivo BLE (${nativeDev.id.slice(0, 6)})`;

    const mapped: BluetoothDevice = {
      id: `ble-${nativeDev.id}`,
      bleDeviceId: nativeDev.id,
      name: realName,
      type: inferDeviceTypeFromName(realName),
      battery: realMeta.battery,
      connected: realMeta.connected,
      paired: true,
      manufacturer: realMeta.manufacturer,
      sourceKind: 'web-bluetooth',
      isRealBLE: true,
    };

    return { device: mapped };
  } catch (err) {
    const domErr = err as Error;
    if (domErr.name === 'NotFoundError') {
      return {
        cancelled: true,
        error: 'No seleccionaste ningún dispositivo Bluetooth o no se encontraron dispositivos en modo visible.',
      };
    }
    if (domErr.name === 'SecurityError' || domErr.name === 'NotAllowedError') {
      return {
        error:
          'Permiso de Bluetooth bloqueado por el navegador o por el iframe de vista previa. Abre la app en su propia pestaña HTTPS o usa "Salidas de audio del sistema".',
      };
    }
    return {
      error: `No se pudo iniciar el escaneo Bluetooth real: ${domErr.message || domErr.name}`,
    };
  }
}

/**
 * Sincroniza dispositivos Bluetooth reales previamente autorizados por el navegador (getDevices).
 */
export async function getPermittedRealBleDevices(): Promise<BluetoothDevice[]> {
  const navBt = (navigator as unknown as NavigatorWithBluetooth).bluetooth;
  if (!navBt || typeof navBt.getDevices !== 'function') return [];

  try {
    const list = await navBt.getDevices();
    const mapped: BluetoothDevice[] = [];
    for (const nativeDev of list) {
      liveBleHandles.set(nativeDev.id, nativeDev);
      attachDisconnectListener(nativeDev);
      const realName = nativeDev.name?.trim() || `Dispositivo BLE (${nativeDev.id.slice(0, 6)})`;
      const isConn = Boolean(nativeDev.gatt?.connected);
      let battery: number | null = null;
      if (isConn) {
        const meta = await readRealBleMetadata(nativeDev);
        battery = meta.battery;
      }
      mapped.push({
        id: `ble-${nativeDev.id}`,
        bleDeviceId: nativeDev.id,
        name: realName,
        type: inferDeviceTypeFromName(realName),
        battery,
        connected: isConn,
        paired: true,
        sourceKind: 'web-bluetooth',
        isRealBLE: true,
      });
    }
    return mapped;
  } catch {
    return [];
  }
}

export async function connectRealBleDevice(bleDeviceId: string): Promise<{
  connected: boolean;
  battery: number | null;
  manufacturer?: string;
  error?: string;
}> {
  let nativeDev = liveBleHandles.get(bleDeviceId);
  if (!nativeDev) {
    await getPermittedRealBleDevices();
    nativeDev = liveBleHandles.get(bleDeviceId);
  }
  if (!nativeDev) {
    return {
      connected: false,
      battery: null,
      error: 'Pulsa "Buscar audífonos" para volver a autorizar este dispositivo Bluetooth en el navegador.',
    };
  }

  attachDisconnectListener(nativeDev);
  const meta = await readRealBleMetadata(nativeDev);
  if (!meta.connected) {
    return {
      connected: false,
      battery: meta.battery,
      error: `No se pudo establecer enlace GATT con "${nativeDev.name || 'el dispositivo'}". Asegúrate de que esté encendido y cerca.`,
    };
  }
  return {
    connected: true,
    battery: meta.battery,
    manufacturer: meta.manufacturer,
  };
}

export function disconnectRealBleDevice(bleDeviceId: string): void {
  const nativeDev = liveBleHandles.get(bleDeviceId);
  if (nativeDev?.gatt?.connected) {
    try {
      nativeDev.gatt.disconnect();
    } catch {
      // Ignorar
    }
  }
}

export async function refreshRealBleBattery(bleDeviceId: string): Promise<number | null> {
  const nativeDev = liveBleHandles.get(bleDeviceId);
  if (!nativeDev?.gatt?.connected) return null;
  const meta = await readRealBleMetadata(nativeDev);
  return meta.battery;
}

export interface SystemAudioScanResult {
  devices: BluetoothDevice[];
  selectedSinkId?: string;
  error?: string;
}

/**
 * Detecta salidas de audio reales conectadas al sistema operativo (Bluetooth A2DP, audífonos USB/cable, altavoces).
 */
export async function scanRealSystemAudioOutputs(
  interactivePermission = false
): Promise<SystemAudioScanResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return {
      devices: [],
      error: 'Tu navegador no permite listar salidas de audio del sistema.',
    };
  }

  const mediaDev = navigator.mediaDevices as MediaDevicesWithSelectOutput;
  let pickedSinkId: string | undefined;

  if (interactivePermission) {
    if (typeof mediaDev.selectAudioOutput === 'function') {
      try {
        const picked = await mediaDev.selectAudioOutput();
        if (picked?.deviceId) {
          pickedSinkId = picked.deviceId;
        }
      } catch (err) {
        const e = err as Error;
        if (e.name === 'NotAllowedError') {
          // Continuar intentando enumerateDevices / permiso de micrófono para revelar etiquetas
        }
      }
    }

    if (!pickedSinkId && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        // Si el usuario deniega permiso de audio, enumerateDevices seguirá mostrando las salidas disponibles si ya hubo permiso previo
      }
    }
  }

  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    const outputs = all.filter((d) => d.kind === 'audiooutput');
    const namedOutputs = outputs.filter((d) => d.label && d.label.trim().length > 0);

    if (namedOutputs.length === 0) {
      return {
        devices: [],
        error: interactivePermission
          ? 'El navegador ocultó los nombres de salida de audio por privacidad. Concede permiso de audio o conecta audífonos en el sistema e inténtalo de nuevo.'
          : undefined,
      };
    }

    const mapped: BluetoothDevice[] = namedOutputs
      .filter((d) => d.deviceId !== 'communications')
      .map((d) => {
        const cleanName = d.label.replace(/^Default\s*-\s*/i, '').replace(/^Predeterminado\s*-\s*/i, '').trim() || d.label;
        const isSelected = pickedSinkId ? d.deviceId === pickedSinkId : d.deviceId === 'default';
        return {
          id: `out-${d.deviceId}`,
          sinkId: d.deviceId,
          name: cleanName,
          type: inferDeviceTypeFromName(cleanName),
          battery: null,
          connected: isSelected,
          paired: true,
          sourceKind: 'audio-output',
          isRealBLE: false,
        };
      });

    return { devices: mapped, selectedSinkId: pickedSinkId };
  } catch (err) {
    return {
      devices: [],
      error: `Error al consultar salidas de audio del sistema: ${(err as Error).message}`,
    };
  }
}
