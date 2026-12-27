"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Volume2 } from "lucide-react";
import { takeFloor, useAutoplay } from "@/lib/autoplay";

/**
 * A round play/pause button for one short recording (a stop's human moment,
 * its reflection, a journey's introduction). Nothing downloads until the
 * visitor taps it, or it starts by itself with `auto`. `label` names what it
 * reads, for screen readers.
 */
export function AudioButton({ src, label, auto = false, className = "" }: { src: string; label: string; auto?: boolean; className?: string }) {
  const t = useTranslations("journey");
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const on = () => {
      takeFloor(a);
      setPlaying(true);
    };
    const off = () => setPlaying(false);
    a.addEventListener("playing", on);
    a.addEventListener("pause", off);
    a.addEventListener("ended", off);
    a.addEventListener("error", off);
    return () => {
      a.removeEventListener("playing", on);
      a.removeEventListener("pause", off);
      a.removeEventListener("ended", off);
      a.removeEventListener("error", off);
      a.pause();
    };
  }, [src]);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (!a.paused) {
      a.pause();
      return;
    }
    takeFloor(a);
    a.play().catch(() => setPlaying(false));
  };

  useAutoplay(auto ? src : null, async () => {
    try {
      await ref.current?.play();
      return true;
    } catch {
      return false;
    }
  });

  return (
    <button
      type="button"
      data-audio-control
      onClick={toggle}
      aria-label={`${playing ? t("pause") : t("listen")}: ${label}`}
      aria-pressed={playing}
      className={`press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-brand ${className}`}
    >
      {playing ? <Pause aria-hidden="true" className="h-5 w-5" /> : <Volume2 aria-hidden="true" className="h-5 w-5" />}
      <audio ref={ref} src={src} preload="none" />
    </button>
  );
}
