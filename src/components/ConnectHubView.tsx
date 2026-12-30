import React, { useEffect, useState } from 'react';
import { Bluetooth, Disc3, Globe, Radio } from 'lucide-react';
import { BluetoothDevice, ProgressMotionStyle, ProgressTipStyle } from '../types/prismatune';
import { BluetoothModule } from './modules/BluetoothModule';
import { StreamingHubModule } from './modules/StreamingHubModule';
import { WebRadioModule } from './modules/WebRadioModule';

export type ConnectSubTab = 'radio' | 'bluetooth' | 'spotify' | 'soundcloud';

interface ConnectHubViewProps {
  liquidGlass: boolean;
  christmasMode: boolean;
  isOnline: boolean;
  volume: number;
  muted: boolean;
  btDevices: BluetoothDevice[];
  autoConnectBt: boolean;
  progressBarAnimated: boolean;
  progressBarStyle: ProgressMotionStyle;
  progressBarTip: ProgressTipStyle;
  initialSubTab?: ConnectSubTab;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onPauseMainAudio: () => void;
  onUpdateBtDevices: (next: BluetoothDevice[]) => void;
  onToggleAutoConnectBt: () => void;
}

export const ConnectHubView: React.FC<ConnectHubViewProps> = ({
  liquidGlass,
  christmasMode,
  isOnline,
  volume,
  muted,
  btDevices,
  autoConnectBt,
  progressBarAnimated,
  progressBarStyle,
  progressBarTip,
  initialSubTab = 'radio',
  onChangeVolume,
  onToggleMute,
  onPauseMainAudio,
  onUpdateBtDevices,
  onToggleAutoConnectBt,
}) => {
  const [subTab, setSubTab] = useState<ConnectSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const pills: { id: ConnectSubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'radio', label: 'Radio FM', icon: <Radio className="h-3.5 w-3.5" /> },
    { id: 'bluetooth', label: 'Bluetooth', icon: <Bluetooth className="h-3.5 w-3.5" /> },
    { id: 'spotify', label: 'Spotify', icon: <Disc3 className="h-3.5 w-3.5" /> },
    { id: 'soundcloud', label: 'SoundCloud', icon: <Globe className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex flex-1 flex-col gap-2">
      <div className="px-4 pt-2">
        <div
          className={`ios-glass-capsule grid grid-cols-4 gap-1 rounded-full p-1 ${
            christmasMode ? 'christmas-shell-frost' : ''
          }`}
        >
          {pills.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`press-spring flex min-h-[38px] items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all ${
                subTab === item.id
                  ? 'ios-glass-segment-active text-[#ff2d55]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {subTab === 'radio' && (
        <WebRadioModule
          liquidGlass={liquidGlass}
          christmasMode={christmasMode}
          isOnline={isOnline}
          volume={volume}
          muted={muted}
          onChangeVolume={onChangeVolume}
          onToggleMute={onToggleMute}
          onPauseMainAudio={onPauseMainAudio}
        />
      )}

      {subTab === 'bluetooth' && (
        <BluetoothModule
          liquidGlass={liquidGlass}
          devices={btDevices}
          autoConnect={autoConnectBt}
          onUpdateDevices={onUpdateBtDevices}
          onToggleAutoConnect={onToggleAutoConnectBt}
        />
      )}

      {(subTab === 'spotify' || subTab === 'soundcloud') && (
        <StreamingHubModule
          liquidGlass={liquidGlass}
          initialPlatform={subTab}
          isOnline={isOnline}
          internalVolume={muted ? 0 : Math.min(1, volume)}
          progressBarAnimated={progressBarAnimated}
          progressBarStyle={progressBarStyle}
          progressBarTip={progressBarTip}
          onPauseLocalAudio={onPauseMainAudio}
        />
      )}
    </div>
  );
};
