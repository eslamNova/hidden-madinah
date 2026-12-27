"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * Recorded voices start by themselves, unless the visitor turned that off.
 *
 * Browsers refuse sound before the visitor has touched the page, so a refused
 * start waits for their first tap or key press. Any control that handles sound
 * itself carries data-audio-control: tapping it is the visitor's own decision,
 * not a cue to start. One recording plays at a time across the whole site.
 */
const KEY = "hm-autoplay";
const EVENT = "hm-autoplay-change";

export function autoplayOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

export function setAutoplay(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useAutoplaySetting(): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      return () => window.removeEventListener(EVENT, cb);
    },
    autoplayOn,
    () => true
  );
}

let current: HTMLAudioElement | null = null;

/** Call when `a` starts: whatever else was playing pauses. */
export function takeFloor(a: HTMLAudioElement) {
  if (current && current !== a && !current.paused) current.pause();
  current = a;
}

/** True while a recording is playing. */
export const isSpeaking = () => !!current && !current.paused && !current.ended;

/**
 * Starts a recording when `key` (its URL) appears. `start` resolves to false
 * when the browser refused, and is tried once more on the first tap.
 */
export function useAutoplay(key: string | null, start: () => Promise<boolean>) {
  const startRef = useRef(start);
  useEffect(() => {
    startRef.current = start;
  });
  useEffect(() => {
    if (!key || !autoplayOn()) return;
    let live = true;
    const off = () => document.removeEventListener("click", onFirst, true);
    const onFirst = (e: MouseEvent) => {
      off();
      // Links lead away, and sound controls speak for themselves.
      if ((e.target as Element | null)?.closest?.("a[href],[data-audio-control]")) return;
      if (live && autoplayOn() && !isSpeaking()) void startRef.current();
    };
    // A moment's delay: React's development double mount, and pages passed through quickly, start nothing.
    const timer = window.setTimeout(() => {
      if (isSpeaking()) return;
      void startRef.current().then((ok) => {
        if (!ok && live) document.addEventListener("click", onFirst, true);
      });
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(timer);
      off();
    };
  }, [key]);
}
