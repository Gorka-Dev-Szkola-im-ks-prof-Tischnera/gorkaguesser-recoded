'use client'

/**
 * Shell state that lives outside React's tree: which sheet is open, and
 * whether the current screen has asked the HUD or the dock to step aside.
 *
 * Module state read through `useSyncExternalStore`, the same shape as
 * `lib/reducedMotion.ts` and `components/AccessibilityProvider.tsx`. No
 * provider is needed, so a game screen deep in a page, a toast action or the
 * dock itself can open a sheet without prop-drilling or another context.
 *
 * The opt-out is also mirrored onto `<html>` as `data-gg-no-hud` /
 * `data-gg-no-dock`, so CSS (the bottom padding of `main`, the dock stack in
 * AppDocks) can react before React re-renders anything.
 */
import { useSyncExternalStore } from 'react'

/* ── Sheets ─────────────────────────────────────────────────────────────── */

/** 'online' is the online list, opened from the HUD (components/realtime/OnlineSheet.tsx). */
export type ShellSheetId = 'settings' | 'more' | 'online'

let openSheetId: ShellSheetId | null = null
const sheetListeners = new Set<() => void>()

function emitSheet() {
  for (const listener of sheetListeners) listener()
}

/** Open one of the shell sheets. Opening a second one replaces the first. */
export function openShellSheet(id: ShellSheetId): void {
  if (openSheetId === id) return
  openSheetId = id
  emitSheet()
}

export function closeShellSheet(): void {
  if (openSheetId === null) return
  openSheetId = null
  emitSheet()
}

function subscribeSheet(listener: () => void): () => void {
  sheetListeners.add(listener)
  return () => {
    sheetListeners.delete(listener)
  }
}

/** The sheet that is open right now, or null. */
export function useOpenShellSheet(): ShellSheetId | null {
  return useSyncExternalStore(
    subscribeSheet,
    () => openSheetId,
    () => null,
  )
}

/* ── Chrome opt-out ─────────────────────────────────────────────────────── */

export interface ShellChrome {
  /** False while some mounted screen asked the top HUD to hide. */
  hud: boolean
  /** False while some mounted screen asked the bottom dock to hide. */
  dock: boolean
}

const SHOWN: ShellChrome = { hud: true, dock: true }

/* Counters, not booleans: two screens can ask at once (a game screen and a
   results overlay inside it), and the chrome must come back only when the
   last one lets go. */
let hudHiders = 0
let dockHiders = 0
let chromeSnapshot: ShellChrome = SHOWN
const chromeListeners = new Set<() => void>()

function publishChrome() {
  const next: ShellChrome = { hud: hudHiders === 0, dock: dockHiders === 0 }
  if (next.hud === chromeSnapshot.hud && next.dock === chromeSnapshot.dock) return
  chromeSnapshot = next
  const root = document.documentElement
  if (next.hud) root.removeAttribute('data-gg-no-hud')
  else root.setAttribute('data-gg-no-hud', '')
  if (next.dock) root.removeAttribute('data-gg-no-dock')
  else root.setAttribute('data-gg-no-dock', '')
  for (const listener of chromeListeners) listener()
}

/**
 * Ask the shell to hide the HUD and/or the dock. Returns the release
 * function; call it on unmount. `HideShellChrome` wraps this for JSX.
 */
export function hideShellChrome(parts: { hud?: boolean; dock?: boolean }): () => void {
  const hud = parts.hud === true
  const dock = parts.dock === true
  if (hud) hudHiders += 1
  if (dock) dockHiders += 1
  publishChrome()
  let released = false
  return () => {
    if (released) return
    released = true
    if (hud) hudHiders = Math.max(0, hudHiders - 1)
    if (dock) dockHiders = Math.max(0, dockHiders - 1)
    publishChrome()
  }
}

function subscribeChrome(listener: () => void): () => void {
  chromeListeners.add(listener)
  return () => {
    chromeListeners.delete(listener)
  }
}

/** Whether the HUD and the dock should currently be on screen. */
export function useShellChrome(): ShellChrome {
  return useSyncExternalStore(
    subscribeChrome,
    () => chromeSnapshot,
    () => SHOWN,
  )
}
