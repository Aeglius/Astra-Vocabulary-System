/**
 * Astra Vocabulary System - Native Tauri v2 Desktop Bridge (v7.0)
 * Gracefully no-ops in standard browser / GitHub Pages mode.
 */

import type { ThemeMode, ThemeStyle } from '../types';

interface TauriCore {
  invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

interface TauriGlobal {
  core?: TauriCore;
}

function getTauriCore(): TauriCore | null {
  if (typeof window === 'undefined') return null;
  const g = (window as unknown as { __TAURI__?: TauriGlobal }).__TAURI__;
  return g?.core ?? null;
}

export function isDesktopApp(): boolean {
  return getTauriCore() !== null;
}

export function initDesktopCssVars(): void {
  if (typeof document === 'undefined') return;
  const desktop = isDesktopApp();
  document.documentElement.setAttribute('data-desktop', desktop ? 'on' : 'off');
  document.documentElement.style.setProperty('--desktop-bar-h', desktop ? '36px' : '0px');
}

export async function desktopInvoke<T = unknown>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<T | null> {
  const core = getTauriCore();
  if (!core) return null;
  try {
    return await core.invoke<T>(cmd, args);
  } catch {
    return null;
  }
}

export async function desktopGetBackendUrl(): Promise<string | null> {
  return desktopInvoke<string>('get_backend_url');
}

export async function desktopAppReady(): Promise<void> {
  await desktopInvoke('app_ready');
}

export async function desktopMinimize(): Promise<void> {
  await desktopInvoke('window_minimize');
}

export async function desktopToggleMaximize(): Promise<boolean> {
  const res = await desktopInvoke<boolean>('window_toggle_maximize');
  return Boolean(res);
}

export async function desktopIsMaximized(): Promise<boolean> {
  const res = await desktopInvoke<boolean>('window_is_maximized');
  return Boolean(res);
}

export async function desktopStartDrag(): Promise<void> {
  await desktopInvoke('window_start_drag');
}

export async function desktopTogglePin(): Promise<boolean> {
  const res = await desktopInvoke<boolean>('window_toggle_pin');
  return Boolean(res);
}

export async function desktopClose(): Promise<void> {
  await desktopInvoke('window_close');
}

export async function desktopSyncWindowTheme(
  themeStyle: ThemeStyle,
  themeMode: ThemeMode
): Promise<void> {
  await desktopInvoke('set_window_theme', { style: themeStyle, mode: themeMode });
}

export async function desktopOpenFolder(target: 'root' | 'wordbooks' | 'data'): Promise<void> {
  await desktopInvoke('open_app_folder', { target });
}
