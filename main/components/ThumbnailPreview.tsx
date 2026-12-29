import React from 'react';

export interface ThumbnailPreviewState {
  videoId: string;
  x: number;
  y: number;
}

interface ThumbnailPreviewProps {
  preview: ThumbnailPreviewState | null;
}

export const ThumbnailPreview: React.FC<ThumbnailPreviewProps> = ({ preview }) => {
  if (!preview) {
    return (
      <iframe
        id="iframe-thumbnail"
        title="thumbnail-preview"
        width={312}
        height={0}
        src="about:blank"
        scrolling="no"
        className="rounded-lg shadow-xl border border-slate-200 bg-white pointer-events-none"
        style={{
          display: 'none',
          opacity: 0,
          position: 'fixed',
          bottom: '36px',
          left: '25px',
          zIndex: 50,
          border: 0,
        }}
      />
    );
  }

  let x = preview.x;
  let y = preview.y;
  if (y + 176 > window.innerHeight) {
    y = y - 176 - 10;
  }
  if (x + 312 > window.innerWidth) {
    x = x - 312 - 10;
  }

  return (
    <iframe
      id="iframe-thumbnail"
      title="thumbnail-preview"
      width={312}
      height={176}
      src={`http://ext.nicovideo.jp/thumb/${preview.videoId}`}
      scrolling="no"
      className="rounded-lg shadow-xl border border-slate-200 bg-white pointer-events-none"
      style={{
        display: 'block',
        opacity: 1,
        position: 'fixed',
        left: `${Math.max(4, x + 5)}px`,
        top: `${Math.max(4, y + 5)}px`,
        zIndex: 50,
        border: 0,
      }}
    />
  );
};
