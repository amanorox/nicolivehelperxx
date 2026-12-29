import type { VideoInformation } from './datastruct';

/**
 * メインウィンドウがサブウィンドウ (window.opener) 向けに公開する型付きブリッジ。
 * 複数の放送ウィンドウを同時に開いている場合でも、それぞれのサブウィンドウが
 * 自身の親ウィンドウ (opener) を正確に操作できるように維持する。
 */
export interface NicoLiveOpenerBridge {
  NicoLiveHelper: {
    getLiveId: () => string;
    isCaster: () => boolean;
    isConnected: () => boolean;
    getVideoInfo: (video_id: string) => Promise<VideoInformation>;
    sortVideoList: (queue: VideoInformation[], type: number, order: number) => void;
    enquete: (
      q: string,
      a1?: string,
      a2?: string,
      a3?: string,
      a4?: string,
      a5?: string,
      a6?: string,
      a7?: string,
      a8?: string,
      a9?: string
    ) => Promise<void>;
    enqueteShowResult: () => Promise<void>;
    enqueteEnd: () => Promise<void>;
    sendComment: (mail: string, text: string) => void;
  };
  NicoLiveComment: {
    sendCommentCore: (comment: string, mail?: string) => void;
  };
  NicoLiveStock: {
    addStocks: (video_id: string) => Promise<void>;
    addStock: (video_id: string) => void;
  };
  NicoLiveRequest: {
    addRequests: (video_id: string) => Promise<void>;
  };
  NicoLiveHistory: {
    history: VideoInformation[];
  };
}

export function registerOpenerBridge(bridge: NicoLiveOpenerBridge): void {
  const win = window as unknown as Partial<NicoLiveOpenerBridge>;
  win.NicoLiveHelper = bridge.NicoLiveHelper;
  win.NicoLiveComment = bridge.NicoLiveComment;
  win.NicoLiveStock = bridge.NicoLiveStock;
  win.NicoLiveRequest = bridge.NicoLiveRequest;
  win.NicoLiveHistory = bridge.NicoLiveHistory;
}

export function getOpenerBridge(): NicoLiveOpenerBridge | null {
  try {
    const op = window.opener as Partial<NicoLiveOpenerBridge> | null;
    if (op && op.NicoLiveHelper) {
      return op as NicoLiveOpenerBridge;
    }
  } catch {
    // cross-origin or detached opener
  }
  return null;
}
