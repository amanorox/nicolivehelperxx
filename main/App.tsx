import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ContextMenu, type ContextMenuState } from '../libs/components/ContextMenu';
import { registerOpenerBridge } from './bridge';
import { NicoLiveComment } from './comment';
import { AlertBanner } from './components/AlertBanner';
import { CommentTab } from './components/CommentTab';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HistoryTab } from './components/HistoryTab';
import { HostPermissionAlert } from './components/HostPermissionAlert';
import { RequestTab } from './components/RequestTab';
import { StockTab } from './components/StockTab';
import { ThumbnailPreview, type ThumbnailPreviewState } from './components/ThumbnailPreview';
import { UserManageTab } from './components/UserManageTab';
import { NicoLiveHistory } from './history';
import { KeyboardShortcut } from './keyboardshortcut';
import { NicoLiveMylist } from './mylist';
import { NicoLiveHelper } from './nicolivehelper';
import { NicoLiveRequest } from './request';
import { NicoLiveStock } from './stock';
import { UserManage } from './usermanage';
import { VideoListHelper } from './videolisthelper';
import { WindowManage, type MainTabId } from './windowmanage';

export const App: React.FC = () => {
  const [, forceUpdate] = useReducer((x: number) => x + 1, 0);
  const [activeTab, setActiveTab] = useState<MainTabId>(() => WindowManage.getSavedActiveTab());
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<ThumbnailPreviewState | null>(null);
  const activeTabRef = useRef<MainTabId>(activeTab);
  activeTabRef.current = activeTab;

  useEffect(() => {
    const unsubs = [
      NicoLiveHelper.subscribe(forceUpdate),
      NicoLiveRequest.subscribe(forceUpdate),
      NicoLiveStock.subscribe(forceUpdate),
      NicoLiveComment.subscribe(forceUpdate),
      NicoLiveHistory.subscribe(forceUpdate),
      NicoLiveMylist.subscribe(forceUpdate),
      UserManage.subscribe(forceUpdate),
    ];

    // サブウィンドウ (window.opener) 向けの型付きブリッジを公開
    registerOpenerBridge({
      NicoLiveHelper: {
        getLiveId: () => NicoLiveHelper.getLiveId(),
        isCaster: () => NicoLiveHelper.isCaster(),
        isConnected: () => NicoLiveHelper.isConnected(),
        getVideoInfo: (video_id) => NicoLiveHelper.getVideoInfo(video_id),
        sortVideoList: (queue, type, order) => NicoLiveHelper.sortVideoList(queue, type, order),
        enquete: (...args) => NicoLiveHelper.enquete(...args),
        enqueteShowResult: () => NicoLiveHelper.enqueteShowResult(),
        enqueteEnd: () => NicoLiveHelper.enqueteEnd(),
        sendComment: (mail, text) => NicoLiveHelper.sendComment(mail, text),
      },
      NicoLiveComment: {
        sendCommentCore: (comment, mail) => NicoLiveComment.sendCommentCore(comment, mail),
      },
      NicoLiveStock: {
        addStocks: (video_id) => NicoLiveStock.addStocks(video_id),
        addStock: (video_id) => NicoLiveStock.addStock(video_id),
      },
      NicoLiveRequest: {
        addRequests: (video_id) => NicoLiveRequest.addRequests(video_id),
      },
      NicoLiveHistory: {
        get history() {
          return NicoLiveHistory.history;
        },
      },
    });

    const cleanupShortcuts = KeyboardShortcut.init();
    void WindowManage.restoreWindowPosition();
    void NicoLiveHelper.init();

    // ストックタブ以外ではドロップによるページ遷移を禁止する
    const cancelDrag = (ev: DragEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
    };
    window.addEventListener('dragenter', cancelDrag);
    window.addEventListener('dragover', cancelDrag);
    window.addEventListener('drop', cancelDrag);

    // ウィンドウを閉じるタイミングで同期的に localStorage へ保存する
    const handleBeforeLeave = () => {
      WindowManage.saveActiveTab(activeTabRef.current);
      WindowManage.saveWindowPosition();
      NicoLiveComment.destroy();
      NicoLiveMylist.destroy();
    };
    window.addEventListener('pagehide', handleBeforeLeave);
    window.addEventListener('beforeunload', handleBeforeLeave);

    return () => {
      unsubs.forEach((fn) => fn());
      cleanupShortcuts();
      window.removeEventListener('dragenter', cancelDrag);
      window.removeEventListener('dragover', cancelDrag);
      window.removeEventListener('drop', cancelDrag);
      window.removeEventListener('pagehide', handleBeforeLeave);
      window.removeEventListener('beforeunload', handleBeforeLeave);
    };
  }, []);

  const handleSelectTab = useCallback((tab: MainTabId) => {
    setActiveTab(tab);
    WindowManage.saveActiveTab(tab);
  }, []);

  const handleShowThumbnail = useCallback((preview: ThumbnailPreviewState) => {
    setThumbnailPreview(preview);
  }, []);

  const handleHideThumbnail = useCallback(() => {
    setThumbnailPreview(null);
  }, []);

  const requestCount = VideoListHelper.countPlayable(NicoLiveRequest.request);
  const stockCount = VideoListHelper.countPlayable(NicoLiveStock.stock);

  return (
    <div className="h-screen overflow-hidden bg-slate-50 text-slate-900 flex flex-col">
      <HostPermissionAlert
        visible={NicoLiveHelper.needsHostPermission}
        onGrant={() => void NicoLiveHelper.requestHostPermissions()}
      />

      <Header
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        requestCount={requestCount}
        stockCount={stockCount}
        onOpenContextMenu={setContextMenu}
      />

      <div className="tab-content flex-1 min-h-0 overflow-hidden bg-slate-50">
        <RequestTab
          active={activeTab === '#tab-request'}
          onOpenContextMenu={setContextMenu}
          onShowThumbnail={handleShowThumbnail}
          onHideThumbnail={handleHideThumbnail}
        />
        <StockTab
          active={activeTab === '#tab-stock'}
          onOpenContextMenu={setContextMenu}
          onShowThumbnail={handleShowThumbnail}
          onHideThumbnail={handleHideThumbnail}
        />
        <CommentTab
          active={activeTab === '#tab-comment'}
          onOpenContextMenu={setContextMenu}
          onShowThumbnail={handleShowThumbnail}
          onHideThumbnail={handleHideThumbnail}
        />
        <HistoryTab
          active={activeTab === '#tab-history'}
          onOpenContextMenu={setContextMenu}
          onShowThumbnail={handleShowThumbnail}
          onHideThumbnail={handleHideThumbnail}
        />
        <UserManageTab active={activeTab === '#tab-user-manage'} />
      </div>

      <AlertBanner
        visible={NicoLiveHelper.alertVisible}
        message={NicoLiveHelper.alertMessage}
        actionLabel={NicoLiveHelper.alertActionLabel}
        onAction={() => NicoLiveHelper.runAlertAction()}
        onClose={() => NicoLiveHelper.dismissAlert()}
      />

      <Footer />

      <ThumbnailPreview preview={thumbnailPreview} />

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
};
