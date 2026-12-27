"use client";

import { useEffect, useRef, useState } from "react";
import {
  GeolocateControl,
  Map as MaplibreMap,
  Marker,
  NavigationControl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslations } from "next-intl";
import Link from "@/components/i18n/Link";
import { MADINAH_BOUNDS, MADINAH_CENTER } from "@/lib/geo";
import { CATEGORY_META, CATEGORY_ORDER, mapStyleUrl } from "@/lib/maps";
import { useLang } from "@/lib/use-lang";
import { useTheme } from "@/lib/use-theme";
import {
  applyMapLabels,
  createPinElement,
  ensureRtlTextPlugin,
  mapControlCorner,
  mapLocale,
} from "./map-utils";
import { MapBottomSheet, type MapPlacePreview } from "./MapBottomSheet";

export type MapPin = {
  place: MapPlacePreview;
  lat: number;
  lng: number;
};

/**
 * Full-screen category-pinned map of all published places. Pins arrive as
 * SSG props from the server (same 24h revalidate as every other page) — no
 * client-side Supabase fetch, so supabase-js stays out of this bundle and
 * pins mount together with the map instead of popping in later.
 */
export function MapView({ pins }: { pins: MapPin[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MaplibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [selected, setSelected] = useState<MapPlacePreview | null>(null);
  const [loading, setLoading] = useState(true);
  // Camera survives the theme re-create so a toggle never resets the view.
  const viewRef = useRef<{ center: [number, number]; zoom: number } | null>(null);
  const t = useTranslations("map");
  const tPlaces = useTranslations("places");
  const [theme] = useTheme();
  const lang = useLang();

  // Re-created on theme change so the tile style follows light/dark; the
  // markers effect below re-adds the pins (theme and lang in its deps too).
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    ensureRtlTextPlugin();

    const map = new MaplibreMap({
      locale: mapLocale(t),
      container,
      style: mapStyleUrl(theme),
      center: viewRef.current?.center ?? [MADINAH_CENTER.lng, MADINAH_CENTER.lat],
      zoom: viewRef.current?.zoom ?? 12,
      minZoom: 10,
      maxBounds: MADINAH_BOUNDS,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), mapControlCorner(lang));
    map.addControl(new GeolocateControl({ trackUserLocation: false }), mapControlCorner(lang));
    setLoading(true);
    map.on("load", () => {
      applyMapLabels(map, lang);
      setLoading(false);
    });
    mapRef.current = map;

    return () => {
      const c = map.getCenter();
      viewRef.current = { center: [c.lng, c.lat], zoom: map.getZoom() };
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [theme, lang]);

  // Markers mount once — pins are static SSG data.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = pins.map(({ place, lat, lng }) => {
      const el = createPinElement(CATEGORY_META[place.category].color, place.name_ar, `${place.name_ar}، ${tPlaces(`category.${place.category}`)}`);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        setSelected(place);
      });
      return new Marker({ element: el }).setLngLat([lng, lat]).addTo(map);
    });
  }, [pins, theme, lang, tPlaces]);

  return (
    // 5.5rem = floating-dock clearance only; there is no top bar anymore.
    <div className="relative h-[calc(100dvh-5.5rem)] w-full">
      {/* Cross-fade the sand veil away once tiles are ready — the map warms
          up underneath instead of popping into view. */}
      <p
        role="status"
        className={`absolute inset-0 z-10 flex items-center justify-center bg-sand text-lg text-muted transition-opacity duration-500 ease-out ${
          loading ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {loading ? t("loading") : ""}
      </p>
      <h1 className="sr-only">{t("title")}</h1>
      <Link
        href="/places"
        className="sr-only focus:not-sr-only focus:absolute focus:start-3 focus:top-16 focus:z-20 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-paper"
      >
        {t("asList")}
      </Link>
      <div ref={containerRef} className="h-full w-full" role="region" aria-label={t("title")} />
      {/* end = the corner maplibre puts its 48px zoom/geolocate stack in
          (physical left in RTL, right in LTR — see mapControlCorner), so
          inset past it; and below the floating text-size/language row, which
          spans most of a phone's width. Rem-based so it follows the A+ steps. */}
      <details className="absolute end-[4.5rem] top-[calc(max(env(safe-area-inset-top),0.5rem)+3.5rem)] z-10 rounded-2xl border border-ink/10 bg-surface/95 p-2.5 shadow-lg">
        <summary className="press flex min-h-12 cursor-pointer items-center gap-1 rounded-lg px-2 text-base font-semibold">
          {t("legend")}
        </summary>
        <ul className="mt-1 space-y-2 px-2 pb-1 text-base">
          {CATEGORY_ORDER.filter((c) => c !== "other").map((c) => (
            <li key={c} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full border-2 border-surface shadow"
                style={{ backgroundColor: CATEGORY_META[c].color }}
              />
              <span>{tPlaces(`category.${c}`)}</span>
            </li>
          ))}
        </ul>
      </details>
      <MapBottomSheet place={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
