import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Battery,
  Bluetooth,
  BluetoothConnected,
  BluetoothSearching,
  Car,
  Headphones,
  RefreshCw,
  Speaker,
  Trash2,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '../../services/audioEngine';
import {
  checkBluetoothAdapterAvailable,
  connectRealBleDevice,
  disconnectRealBleDevice,
  getBluetoothCapabilities,
  getPermittedRealBleDevices,
  refreshRealBleBattery,
  requestRealBluetoothDevice,
  scanRealSystemAudioOutputs,
} from '../../services/bluetoothService';
import { BluetoothDevice } from '../../types/prismatune';

interface BluetoothModuleProps {
  liquidGlass: boolean;
  devices: BluetoothDevice[];
  autoConnect: boolean;
  onUpdateDevices: (next: BluetoothDevice[]) => void;
  onToggleAutoConnect: () => void;
}

export const BluetoothModule: React.FC<BluetoothModuleProps> = ({
  liquidGlass,
  devices,
  autoConnect,
  onUpdateDevices,
  onToggleAutoConnect,
}) => {
  const [scanningBle, setScanningBle] = useState(false);
  const [scanningOutputs, setScanningOutputs] = useState(false);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [adapterAvailable, setAdapterAvailable] = useState<boolean | null>(null);

  const capabilities = getBluetoothCapabilities();
  const connectedDevice = devices.find((d) => d.connected) || null;
  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  useEffect(() => {
    void checkBluetoothAdapterAvailable().then(setAdapterAvailable);

    const refreshAllReal = async () => {
      const [bleList, outRes] = await Promise.all([
        getPermittedRealBleDevices(),
        scanRealSystemAudioOutputs(false),
      ]);
      if (bleList.length === 0 && outRes.devices.length === 0) return;

      const byId = new Map<string, BluetoothDevice>();
      devices.forEach((d) => {
        if (d.sourceKind === 'web-bluetooth') byId.set(d.id, d);
      });
      bleList.forEach((b) => {
        const prev = byId.get(b.id);
        byId.set(b.id, {
          ...b,
          battery: b.battery ?? prev?.battery ?? null,
        });
      });
      outRes.devices.forEach((o) => {
        const prev = devices.find((p) => p.id === o.id);
        byId.set(o.id, {
          ...o,
          connected: prev ? prev.connected : o.connected,
        });
      });
      onUpdateDevices(Array.from(byId.values()));
    };

    void refreshAllReal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScanBle = async () => {
    setScanningBle(true);
    setScanError(null);
    setScanMessage(null);

    const res = await requestRealBluetoothDevice();
    setScanningBle(false);

    if (res.error) {
      if (res.cancelled) {
        setScanMessage(res.error);
      } else {
        setScanError(res.error);
      }
      return;
    }

    if (res.device) {
      const target = res.device;
      const next = [
        target,
        ...devices
          .filter((d) => d.id !== target.id)
          .map((d) => (d.sourceKind === 'web-bluetooth' ? { ...d, connected: false } : d)),
      ];
      onUpdateDevices(next);
      setScanMessage(
        target.connected
          ? `Conectado a "${target.name}"${
              target.battery !== null ? ` · Batería real: ${target.battery}%` : ' · Batería no reportada por el dispositivo'
            }.`
          : `Dispositivo emparejado: "${target.name}". Toca Conectar para abrir enlace GATT.`
      );
    }
  };

  const handleScanSystemOutputs = async () => {
    setScanningOutputs(true);
    setScanError(null);
    setScanMessage(null);

    const res = await scanRealSystemAudioOutputs(true);
    setScanningOutputs(false);

    if (res.error) {
      setScanError(res.error);
      return;
    }

    if (res.devices.length === 0) {
      setScanMessage(
        'No se detectaron salidas de audio adicionales en el sistema. Conecta tus audífonos al Bluetooth del dispositivo y vuelve a pulsar.'
      );
      return;
    }

    if (res.selectedSinkId) {
      await audioEngine.setOutputSinkId(res.selectedSinkId);
    }

    const bleOnly = devices.filter((d) => d.sourceKind === 'web-bluetooth');
    const mergedOutputs = res.devices.map((out) => {
      const prev = devices.find((p) => p.id === out.id);
      return {
        ...out,
        connected: res.selectedSinkId
          ? out.sinkId === res.selectedSinkId
          : prev
          ? prev.connected
          : out.connected,
      };
    });

    onUpdateDevices([...bleOnly, ...mergedOutputs]);
    setScanMessage(
      `${res.devices.length} salida(s) de audio reales detectadas en el sistema.`
    );
  };

  const handleToggleConnection = async (device: BluetoothDevice) => {
    setScanError(null);
    setScanMessage(null);
    setBusyDeviceId(device.id);

    try {
      if (device.sourceKind === 'web-bluetooth' && device.bleDeviceId) {
        if (device.connected) {
          disconnectRealBleDevice(device.bleDeviceId);
          onUpdateDevices(
            devices.map((d) => (d.id === device.id ? { ...d, connected: false } : d))
          );
          setScanMessage(`Desconectado de "${device.name}".`);
        } else {
          const res = await connectRealBleDevice(device.bleDeviceId);
          if (!res.connected) {
            setScanError(res.error || `No se pudo conectar a "${device.name}".`);
            return;
          }
          onUpdateDevices(
            devices.map((d) =>
              d.id === device.id
                ? {
                    ...d,
                    connected: true,
                    paired: true,
                    battery: res.battery ?? d.battery,
                    manufacturer: res.manufacturer ?? d.manufacturer,
                  }
                : d.sourceKind === 'web-bluetooth'
                ? { ...d, connected: false }
                : d
            )
          );
          setScanMessage(
            `Conectado a "${device.name}"${
              res.battery !== null ? ` · Batería real: ${res.battery}%` : ''
            }.`
          );
        }
        return;
      }

      if (device.sourceKind === 'audio-output' && device.sinkId) {
        if (device.connected) {
          await audioEngine.setOutputSinkId('');
          onUpdateDevices(
            devices.map((d) => (d.id === device.id ? { ...d, connected: false } : d))
          );
          setScanMessage('Audio devuelto a la salida predeterminada del dispositivo.');
        } else {
          const routed = await audioEngine.setOutputSinkId(device.sinkId);
          if (!routed.ok) {
            setScanError(routed.error || 'No se pudo cambiar la salida de audio.');
            return;
          }
          onUpdateDevices(
            devices.map((d) =>
              d.sourceKind === 'audio-output'
                ? { ...d, connected: d.id === device.id }
                : d
            )
          );
          setScanMessage(`Audio enrutado realmente a "${device.name}".`);
        }
      }
    } finally {
      setBusyDeviceId(null);
    }
  };

  const handleRefreshBattery = async (device: BluetoothDevice) => {
    if (!device.bleDeviceId) return;
    setBusyDeviceId(device.id);
    const pct = await refreshRealBleBattery(device.bleDeviceId);
    setBusyDeviceId(null);

    if (pct !== null) {
      onUpdateDevices(
        devices.map((d) => (d.id === device.id ? { ...d, battery: pct } : d))
      );
      setScanMessage(`Batería actualizada de "${device.name}": ${pct}%`);
    } else {
      setScanMessage(`"${device.name}" no reporta el servicio estándar de batería BLE.`);
    }
  };

  const handleForget = (device: BluetoothDevice) => {
    if (device.sourceKind === 'web-bluetooth' && device.bleDeviceId && device.connected) {
      disconnectRealBleDevice(device.bleDeviceId);
    }
    if (device.sourceKind === 'audio-output' && device.connected) {
      void audioEngine.setOutputSinkId('');
    }
    onUpdateDevices(devices.filter((d) => d.id !== device.id));
  };

  const renderDeviceIcon = (type: BluetoothDevice['type']) => {
    if (type === 'speaker') return <Speaker className="h-5 w-5" />;
    if (type === 'car') return <Car className="h-5 w-5" />;
    return <Headphones className="h-5 w-5" />;
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            Bluetooth y Audífonos Reales
          </h2>
          <p className="text-xs text-slate-400">
            Escaneo real de dispositivos Bluetooth (BLE) y salidas de audio del sistema
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleScanBle}
            disabled={scanningBle}
            className={`flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white ${
              liquidGlass ? 'glass-button-3d' : 'flat-button'
            }`}
          >
            {scanningBle ? (
              <BluetoothSearching className="h-4 w-4 text-sky-300" />
            ) : (
              <Bluetooth className="h-4 w-4 text-sky-300" />
            )}
            <span>{scanningBle ? 'Escaneando...' : 'Buscar audífonos'}</span>
          </button>

          <button
            type="button"
            onClick={handleScanSystemOutputs}
            disabled={scanningOutputs}
            className={`flex min-h-[42px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-100 hover:bg-white/15 ${surface}`}
          >
            <Volume2 className="h-4 w-4 text-rose-300" />
            <span>{scanningOutputs ? 'Detectando...' : 'Salidas del sistema'}</span>
          </button>
        </div>
      </div>

      {/* Hardware Availability Banner if Web Bluetooth isn't exposed */}
      {(!capabilities.hasWebBluetooth || adapterAvailable === false) && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="leading-snug">
            {adapterAvailable === false
              ? 'No se detectó un adaptador Bluetooth encendido en este equipo. Activa el Bluetooth del dispositivo o usa "Salidas del sistema".'
              : 'Web Bluetooth directo requiere Chrome/Edge/Android en HTTPS fuera de visores restringidos. También puedes usar "Salidas del sistema" para detectar y enrutar audífonos ya vinculados en tu teléfono o PC.'}
          </p>
        </div>
      )}

      {scanError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span className="flex-1 leading-snug">{scanError}</span>
        </div>
      )}

      {scanMessage && (
        <div className={`rounded-xl px-3.5 py-2.5 text-xs text-sky-200 ${surface}`}>
          {scanMessage}
        </div>
      )}

      {/* Active Connected Device Spotlight */}
      <div
        className={`rounded-3xl p-4 ${
          liquidGlass ? 'glass-surface' : 'flat-surface'
        }`}
      >
        {connectedDevice ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300">
                {renderDeviceIcon(connectedDevice.type)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="truncate font-display text-base font-semibold text-white">
                    {connectedDevice.name}
                  </h3>
                  <BluetoothConnected className="h-4 w-4 shrink-0 text-sky-300" />
                </div>
                <p className="truncate text-xs text-slate-300">
                  {connectedDevice.sourceKind === 'web-bluetooth'
                    ? 'Conectado por Bluetooth BLE real'
                    : 'Salida de audio activa del sistema'}
                  {connectedDevice.manufacturer ? ` · ${connectedDevice.manufacturer}` : ''}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {connectedDevice.battery !== null ? (
                <div className="flex items-center gap-1.5 font-mono-tabular text-sm font-semibold text-white">
                  <Battery className="h-4 w-4 text-emerald-400" />
                  <span>{connectedDevice.battery}%</span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">Sin telemetría de batería</span>
              )}

              {connectedDevice.sourceKind === 'web-bluetooth' && connectedDevice.bleDeviceId && (
                <button
                  type="button"
                  onClick={() => handleRefreshBattery(connectedDevice)}
                  disabled={busyDeviceId === connectedDevice.id}
                  aria-label="Actualizar batería real"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 py-1.5 text-slate-300">
            <Volume2 className="h-6 w-6 shrink-0 text-slate-400" />
            <div>
              <div className="text-sm font-semibold text-white">
                Salida predeterminada del dispositivo
              </div>
              <div className="text-xs text-slate-400">
                Pulsa &ldquo;Buscar audífonos&rdquo; para emparejar un dispositivo Bluetooth real o &ldquo;Salidas del sistema&rdquo; para usar audífonos ya vinculados.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Auto-connect Toggle */}
      <div className={`flex items-center justify-between rounded-2xl px-4 py-3 ${surface}`}>
        <div>
          <div className="text-sm font-medium text-white">Recordar dispositivos vinculados</div>
          <div className="text-xs text-slate-400">
            Sincronizar automáticamente tus audífonos reales permitidos al abrir PrismaTune
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoConnect}
          onClick={onToggleAutoConnect}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
            autoConnect ? 'bg-rose-600' : 'bg-slate-700'
          }`}
        >
          <span
            className={`block h-5 w-5 rounded-full bg-white transition-transform ${
              autoConnect ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Real Devices List or Honest Empty State */}
      <div className="flex flex-col gap-2">
        {devices.length === 0 ? (
          <div className={`flex flex-col items-center gap-3 rounded-3xl p-6 text-center ${surface}`}>
            <Bluetooth className="h-9 w-9 text-sky-300" />
            <div>
              <div className="text-sm font-semibold text-white">
                Ningún audífono Bluetooth detectado aún
              </div>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Aquí solo aparecen dispositivos reales detectados por tu navegador o sistema operativo. Pulsa &ldquo;Buscar audífonos&rdquo; con tus auriculares encendidos en modo visible.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={handleScanBle}
                disabled={scanningBle}
                className="flex min-h-[42px] items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
              >
                <Bluetooth className="h-4 w-4" />
                <span>Buscar audífonos reales</span>
              </button>
              <button
                type="button"
                onClick={handleScanSystemOutputs}
                disabled={scanningOutputs}
                className={`flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white ${surface}`}
              >
                <Volume2 className="h-4 w-4" />
                <span>Detectar salidas del sistema</span>
              </button>
            </div>
          </div>
        ) : (
          devices.map((device) => {
            const isBusy = busyDeviceId === device.id;
            return (
              <div
                key={device.id}
                className={`flex items-center justify-between gap-3 rounded-2xl p-3.5 ${surface}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      device.connected
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {renderDeviceIcon(device.type)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{device.name}</div>
                    <div className="truncate text-xs text-slate-400">
                      {device.connected ? 'Conectado' : device.paired ? 'Emparejado' : 'Detectado'} ·{' '}
                      {device.battery !== null ? (
                        <span className="font-mono-tabular text-emerald-300">{device.battery}%</span>
                      ) : device.sourceKind === 'audio-output' ? (
                        'Salida de audio'
                      ) : (
                        'Batería no reportada'
                      )}
                      {device.manufacturer ? ` · ${device.manufacturer}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleConnection(device)}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition disabled:opacity-50 ${
                      device.connected
                        ? 'bg-white/15 text-white hover:bg-white/25'
                        : 'bg-rose-600 text-white hover:bg-rose-500'
                    }`}
                  >
                    {isBusy
                      ? 'Procesando...'
                      : device.connected
                      ? 'Desconectar'
                      : 'Conectar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleForget(device)}
                    aria-label={`Olvidar ${device.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
