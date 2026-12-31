import { APP_CONFIG } from '../config/app';
import type { JoinedTripRef } from '../types';

export function getJoinedTrips(): JoinedTripRef[] {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.joinedTrips);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveJoinedTrips(trips: JoinedTripRef[]): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.joinedTrips, JSON.stringify(trips));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertJoinedTrip(ref: JoinedTripRef): JoinedTripRef[] {
  const existing = getJoinedTrips();
  const idx = existing.findIndex((t) => t.tripId === ref.tripId);
  const next =
    idx >= 0
      ? existing.map((t, i) => (i === idx ? ref : t))
      : [ref, ...existing];
  saveJoinedTrips(next);
  return next;
}

export function removeJoinedTrip(tripId: string): JoinedTripRef[] {
  const next = getJoinedTrips().filter((t) => t.tripId !== tripId);
  saveJoinedTrips(next);
  return next;
}

export function getActiveTripId(): string | null {
  try {
    return localStorage.getItem(APP_CONFIG.storageKeys.activeTripId);
  } catch {
    return null;
  }
}

export function setActiveTripId(tripId: string | null): void {
  try {
    if (tripId) {
      localStorage.setItem(APP_CONFIG.storageKeys.activeTripId, tripId);
    } else {
      localStorage.removeItem(APP_CONFIG.storageKeys.activeTripId);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredTheme(): 'light' | 'dark' {
  try {
    const value = localStorage.getItem(APP_CONFIG.storageKeys.theme);
    if (value === 'dark' || value === 'light') return value;
    return 'light'; // Daylight Journal default
  } catch {
    return 'light';
  }
}

export function saveStoredTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.theme, theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredReducedMotion(): boolean {
  try {
    const value = localStorage.getItem(APP_CONFIG.storageKeys.reducedMotion);
    if (value === '1') return true;
    if (value === '0') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  } catch {
    return false;
  }
}

export function saveStoredReducedMotion(reduced: boolean): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.reducedMotion, reduced ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredGyroTilt(): boolean {
  try {
    return localStorage.getItem(APP_CONFIG.storageKeys.gyroTilt) === '1';
  } catch {
    return false;
  }
}

export function saveStoredGyroTilt(enabled: boolean): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.gyroTilt, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}
