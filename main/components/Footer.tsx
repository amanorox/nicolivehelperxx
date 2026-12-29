import React, { useState } from 'react';
import { Slider } from '../../libs/components/Slider';
import { NicoLiveHelper } from '../nicolivehelper';

export const Footer: React.FC = () => {
  const [micSliderOpen, setMicSliderOpen] = useState(false);

  return (
    <footer className="h-8 shrink-0 bg-white border-t border-slate-200 px-2.5 flex items-center gap-2 text-[9pt] text-slate-600 select-none z-20">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
          <svg
            className="w-3.5 h-3.5 text-slate-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
          Vol
        </span>
        <Slider
          id="volume-slider"
          className="w-28 ml-2"
          min={0}
          max={10}
          value={NicoLiveHelper.volumeSliderValue}
          handleLabel={NicoLiveHelper.volumeSliderValue * 10}
          ariaLabel="音量"
          onChange={(val) => NicoLiveHelper.setVolumeSliderValue(val)}
        />
      </div>

      <div className="flex-1" />

      <span
        id="status-autoplay"
        className={`status-pill bg-emerald-50 text-emerald-700 border-emerald-200 ${
          NicoLiveHelper.isAutoplaying ? 'autoplaying' : ''
        }`}
      >
        自動再生
      </span>
      <span
        id="status-allow-request"
        className={`status-pill bg-sky-50 text-sky-700 border-sky-200 ${
          NicoLiveHelper.allowRequest === 0 ? 'allowrequest' : ''
        }`}
      >
        リクエスト受付中
      </span>

      <div
        className="inline-flex items-center gap-1 pl-2 border-l border-slate-200 text-slate-600 tabular-nums"
        title="来場者数"
      >
        <svg
          className="w-3.5 h-3.5 text-slate-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <span id="number-of-listeners" className="font-semibold text-slate-800">
          {NicoLiveHelper.listenersText}
        </span>
      </div>

      <span
        id="live-progress"
        className="pl-2 border-l border-slate-200 font-semibold text-slate-700 tabular-nums"
        title={NicoLiveHelper.liveProgressTitle}
      >
        {NicoLiveHelper.liveProgressText}
      </span>

      {micSliderOpen && (
        <Slider
          id="slider-microphone-volume"
          orientation="vertical"
          min={0}
          max={10}
          value={NicoLiveHelper.micVolumeSliderValue}
          ariaLabel="マイク音量"
          style={{
            position: 'fixed',
            bottom: '38px',
            right: '14px',
            height: '100px',
            zIndex: 40,
          }}
          onChange={(val) => NicoLiveHelper.setMicVolumeSliderValue(val)}
        />
      )}
      <button
        id="microphone-volume-setting"
        type="button"
        title={`マイク音量:${NicoLiveHelper.micVolumeSliderValue}`}
        onClick={() => setMicSliderOpen((prev) => !prev)}
        className="inline-flex items-center justify-center w-6 h-6 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 border-l border-slate-200 pl-1.5 ml-0.5 cursor-pointer transition-colors"
      >
        <svg
          className="w-3.5 h-3.5 pointer-events-none"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="22" />
        </svg>
      </button>
    </footer>
  );
};
