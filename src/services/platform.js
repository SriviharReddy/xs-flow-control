/**
 * Unified desktop platform bridge for Tauri 2 (primary) with safe browser fallback.
 */

export function isTauri() {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

export async function tauriInvoke(cmd, args = {}) {
  if (!isTauri()) {
    throw new Error('Tauri runtime is not available');
  }
  return window.__TAURI_INTERNALS__.invoke(cmd, args);
}

export const platform = {
  isDesktop: () => isTauri(),

  minimizeWindow: () => {
    if (isTauri()) tauriInvoke('window_minimize').catch(() => {});
  },

  maximizeWindow: () => {
    if (isTauri()) tauriInvoke('window_maximize').catch(() => {});
  },

  closeWindow: () => {
    if (isTauri()) tauriInvoke('window_close').catch(() => {});
  },

  getConfig: async () => {
    if (isTauri()) return tauriInvoke('get_app_config');
    return { close_to_tray: true, start_on_boot: false };
  },

  setConfig: async (cfg) => {
    if (isTauri()) return tauriInvoke('update_app_config', { cfg });
    return cfg;
  },

  openExternal: (url) => {
    if (isTauri()) {
      tauriInvoke('open_external_url', { url }).catch(() => {});
    } else if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  },

  updateTrayStatus: (status) => {
    if (isTauri() && status) {
      tauriInvoke('update_tray_status', { status }).catch(() => {});
    }
  },
};

export default platform;
