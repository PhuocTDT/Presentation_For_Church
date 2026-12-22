const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  appMenuLabels: () => ipcRenderer.invoke('app-menu-labels'),
  appMenuPopup: (index, x, y) => ipcRenderer.invoke('app-menu-popup', { index, x, y }),
  setCustomMenubar: (on) => ipcRenderer.invoke('app-menu-custom', !!on),
  refocusPage: () => ipcRenderer.invoke('refocus-page'),
  loadSongs: () => ipcRenderer.invoke('load-songs'),
  bulkReplaceLibraryText: (payload) => ipcRenderer.invoke('bulk-replace-library-text', payload),
  loadSettings: () => ipcRenderer.invoke('load-settings'),
  loadSystemFonts: () => ipcRenderer.invoke('load-system-fonts'),
  loadStyleTemplates: () => ipcRenderer.invoke('load-style-templates'),
  saveStyleTemplate: (payload) => ipcRenderer.invoke('save-style-template', payload),
  deleteStyleTemplate: (templateId) => ipcRenderer.invoke('delete-style-template', templateId),
  duplicateStyleTemplate: (templateId) => ipcRenderer.invoke('duplicate-style-template', templateId),
  loadCustomFonts: () => ipcRenderer.invoke('load-custom-fonts'),
  importCustomFont: () => ipcRenderer.invoke('import-custom-font'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  loadBible: () => ipcRenderer.invoke('load-bible'),
  loadBibleVersions: () => ipcRenderer.invoke('load-bible-versions'),
  importBibleVersion: () => ipcRenderer.invoke('import-bible-version'),
  loadBibleVersionManagerList: () => ipcRenderer.invoke('load-bible-version-manager-list'),
  renameBibleVersion: (payload) => ipcRenderer.invoke('rename-bible-version', payload),
  deleteBibleVersion: (payload) => ipcRenderer.invoke('delete-bible-version', payload),
  setDefaultBibleVersion: (payload) => ipcRenderer.invoke('set-default-bible-version', payload),
  saveBibleVersionOrder: (payload) => ipcRenderer.invoke('save-bible-version-order', payload),
  loadBibleXml: () => ipcRenderer.invoke('load-bible-xml'),
  loadBibleParsed: (fileName) => ipcRenderer.invoke('load-bible-parsed', fileName),
  saveSong: (song) => ipcRenderer.invoke('save-song', song),
  deleteSong: (data) => ipcRenderer.invoke('delete-song', data),
  exportSongsToFile: () => ipcRenderer.invoke('export-songs-to-file'),
  syncPreviousLibrary: () => ipcRenderer.invoke('scan-and-sync-previous-library'),
  importLibraryFolder: () => ipcRenderer.invoke('import-library-from-folder'),
  getDataPathInfo: () => ipcRenderer.invoke('get-data-path-info'),
  openDataFolder: () => ipcRenderer.invoke('open-data-folder'),
  changeDataFolder: () => ipcRenderer.invoke('change-data-folder'),
  reloadDefaultData: () => ipcRenderer.invoke('reload-default-data'),
  onLibrarySyncNotification: (callback) => {
    ipcRenderer.removeAllListeners('library-sync-notification');
    ipcRenderer.on('library-sync-notification', callback);
  },
  showOpenDialog: () => ipcRenderer.invoke('show-open-dialog'),
  showSaveDialog: (data) => ipcRenderer.invoke('show-save-dialog', data),
  saveScheduleToPath: (filePath, data) => ipcRenderer.invoke('save-schedule-to-path', { filePath, data }),
  importMedia: () => ipcRenderer.invoke('import-media'),
  loadMedia: () => ipcRenderer.invoke('load-media'),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  showOpenDialogMulti: (opts) => ipcRenderer.invoke('show-open-dialog-multi', opts),
  importSongsFromFile: (filePaths) => ipcRenderer.invoke('import-songs-from-file', filePaths),
  exportImportTemplates: () => ipcRenderer.invoke('export-import-templates'),
  openLiveWindow: (anchorRect) => ipcRenderer.invoke('open-live-window', anchorRect),
  listDisplays: () => ipcRenderer.invoke('list-displays'),
  closeLiveWindow: () => ipcRenderer.invoke('close-live-window'),
  obsGetStatus: () => ipcRenderer.invoke('obs-get-status'),
  obsSet: (patch) => ipcRenderer.invoke('obs-set', patch),
  obsOpenWindow: () => ipcRenderer.invoke('obs-open-window'),
  liveSendContent: (data) => ipcRenderer.invoke('live-send-content', data),
  liveSendBackground: (data) => ipcRenderer.invoke('live-send-background', data),
  liveSendClear: () => ipcRenderer.invoke('live-send-clear'),
  youtubeResolve: (input) => ipcRenderer.invoke('youtube-resolve', input),
  liveSendYoutube: (data) => ipcRenderer.invoke('live-send-youtube', data),
  pptImport: () => ipcRenderer.invoke('ppt-import'),
  pptOpen: (data) => ipcRenderer.invoke('ppt-open', data),
  pptCommand: (data) => ipcRenderer.invoke('ppt-command', data),
  pptEdit: (name) => ipcRenderer.invoke('ppt-edit', name),
  pptThumbs: (name) => ipcRenderer.invoke('ppt-thumbs', name),
  onPptEvent: (callback) => {
    ipcRenderer.removeAllListeners('ppt-event');
    ipcRenderer.on('ppt-event', callback);
  },
  youtubeReportState: (s) => ipcRenderer.invoke('youtube-state', s),
  // Nhận chính đối tượng File được thả vào: đường dẫn do Electron cấp, trang không tự đặt được.
  importDroppedMedia: (files) => ipcRenderer.invoke('import-dropped-media', Array.from(files || []).map((f) => webUtils.getPathForFile(f)).filter(Boolean)),
  youtubeDownloads: () => ipcRenderer.invoke('youtube-downloads'),
  youtubeDownload: (req) => ipcRenderer.invoke('youtube-download', req),
  youtubeDownloadCancel: () => ipcRenderer.invoke('youtube-download-cancel'),
  youtubeDownloadRemove: (id) => ipcRenderer.invoke('youtube-download-remove', id),
  onYoutubeDownloadProgress: (callback) => {
    ipcRenderer.removeAllListeners('youtube-download-progress');
    ipcRenderer.on('youtube-download-progress', callback);
  },
  onLiveYoutube: (callback) => {
    ipcRenderer.removeAllListeners('live-youtube');
    ipcRenderer.on('live-youtube', callback);
  },
  onLiveFrameHint: (callback) => {
    ipcRenderer.removeAllListeners('live-frame-hint');
    ipcRenderer.on('live-frame-hint', callback);
  },
  onYoutubeState: (callback) => {
    ipcRenderer.removeAllListeners('youtube-state');
    ipcRenderer.on('youtube-state', callback);
  },
  quitApp: () => ipcRenderer.invoke('quit-app'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  getCpuUsage: () => ipcRenderer.invoke('get-cpu-usage'),
  onLiveWindowClosed: (callback) => {
    ipcRenderer.removeAllListeners('live-window-closed');
    ipcRenderer.on('live-window-closed', callback);
  },
  onLiveWindowOpened: (callback) => {
    ipcRenderer.removeAllListeners('live-window-opened');
    ipcRenderer.on('live-window-opened', callback);
  },
  onMenuAction: (callback) => {
    ipcRenderer.removeAllListeners('menu-action');
    ipcRenderer.on('menu-action', callback);
  },
  onOpenScheduleFile: (callback) => {
    ipcRenderer.removeAllListeners('open-schedule-file');
    ipcRenderer.on('open-schedule-file', callback);
  },
  onLiveUpdateContent: (callback) => {
    ipcRenderer.removeAllListeners('live-update-content');
    ipcRenderer.on('live-update-content', callback);
  },
  onLiveUpdateBackground: (callback) => {
    ipcRenderer.removeAllListeners('live-update-background');
    ipcRenderer.on('live-update-background', callback);
  },
  onLiveClear: (callback) => {
    ipcRenderer.removeAllListeners('live-clear');
    ipcRenderer.on('live-clear', callback);
  },
  onLiveRefreshCustomFonts: (callback) => {
    ipcRenderer.removeAllListeners('live-refresh-custom-fonts');
    ipcRenderer.on('live-refresh-custom-fonts', callback);
  },

  // Band Comm — LAN chat channel for the worship band (sidebar in index.html).
  // See band-comm-plan.md.
  bandComm: {
    start: () => ipcRenderer.invoke('band-comm-start'),
    stop: () => ipcRenderer.invoke('band-comm-stop'),
    getStatus: () => ipcRenderer.invoke('band-comm-status'),
    getConfig: () => ipcRenderer.invoke('band-comm-get-config'),
    saveConfig: (cfg) => ipcRenderer.invoke('band-comm-save-config', cfg),
    send: (payload) => ipcRenderer.invoke('band-comm-send', payload),
    ackAlert: (payload) => ipcRenderer.invoke('band-comm-ack', payload),
    resolveAlert: (payload) => ipcRenderer.invoke('band-comm-resolve', payload),
    galleryList: () => ipcRenderer.invoke('band-comm-gallery-list'),
    galleryAdd: (payload) => ipcRenderer.invoke('band-comm-gallery-add', payload),
    galleryRemove: (id) => ipcRenderer.invoke('band-comm-gallery-remove', id),
    galleryRemoveMany: (ids) => ipcRenderer.invoke('band-comm-gallery-remove-many', ids),
    galleryClear: () => ipcRenderer.invoke('band-comm-gallery-clear'),
    galleryReorder: (ids) => ipcRenderer.invoke('band-comm-gallery-reorder', ids),
    presenceList: () => ipcRenderer.invoke('band-comm-presence-list'),
    blockedList: () => ipcRenderer.invoke('band-comm-blocked-list'),
    kickClient: (clientId) => ipcRenderer.invoke('band-comm-kick', clientId),
    blockClient: (clientId) => ipcRenderer.invoke('band-comm-block', clientId),
    unblockProfile: (profileId) => ipcRenderer.invoke('band-comm-unblock', profileId),
    onMessage: (callback) => {
      ipcRenderer.removeAllListeners('band-comm-event');
      ipcRenderer.on('band-comm-event', callback);
    },
    onPresence: (callback) => {
      ipcRenderer.removeAllListeners('band-comm-presence');
      ipcRenderer.on('band-comm-presence', callback);
    },
    onServerStatus: (callback) => {
      ipcRenderer.removeAllListeners('band-comm-status-changed');
      ipcRenderer.on('band-comm-status-changed', callback);
    },
    onTogglePanel: (callback) => {
      ipcRenderer.removeAllListeners('band-comm-toggle-panel');
      ipcRenderer.on('band-comm-toggle-panel', callback);
    },
    onSetlist: (callback) => {
      ipcRenderer.removeAllListeners('band-comm-setlist');
      ipcRenderer.on('band-comm-setlist', callback);
    },
    // Bài hát mới do thành viên tạo trên trang web /setlist/: operator duyệt LÚC NẠP SETLIST (index.html reviewNewWebSongs).
    songInboxPending: () => ipcRenderer.invoke('band-song-pending'),
    songInboxReject: (payload) => ipcRenderer.invoke('band-song-reject', payload),
    onTunnelLoginUrl: (callback) => {
      ipcRenderer.removeAllListeners('band-comm-tunnel-login-url');
      ipcRenderer.on('band-comm-tunnel-login-url', callback);
    },
    // Đăng nhập tài khoản (band-comm-plan.md §11) — operator (laptop) là nơi
    // DUY NHẤT tạo/sửa/xoá tài khoản, xem tab "Tài khoản" trong sidebar.
    accounts: {
      list: () => ipcRenderer.invoke('band-accounts-list'),
      create: (payload) => ipcRenderer.invoke('band-accounts-create', payload),
      update: (payload) => ipcRenderer.invoke('band-accounts-update', payload),
      updatePassword: (payload) => ipcRenderer.invoke('band-accounts-update-password', payload),
      setActive: (payload) => ipcRenderer.invoke('band-accounts-set-active', payload),
      remove: (id) => ipcRenderer.invoke('band-accounts-remove', id)
    },
    // Đăng nhập CỦA chính operator — gate mở Kênh Band cho bản cài mới (xem
    // main.js's app.whenReady()). Khác hẳn `accounts` ở trên (đó là operator
    // cấp tài khoản cho band member).
    operatorAuth: {
      getStatus: () => ipcRenderer.invoke('band-operator-auth-status'),
      requestAccess: (payload) => ipcRenderer.invoke('band-operator-request-access', payload),
      forgotPassword: (payload) => ipcRenderer.invoke('band-operator-forgot-password', payload),
      resetPassword: (payload) => ipcRenderer.invoke('band-operator-reset-password', payload),
      login: (payload) => ipcRenderer.invoke('band-operator-auth-login', payload),
      setNewPassword: (payload) => ipcRenderer.invoke('band-operator-auth-new-password', payload),
      logout: () => ipcRenderer.invoke('band-operator-auth-logout')
    }
  }
});
