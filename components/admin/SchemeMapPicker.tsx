"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";

type Props = {
  latitude: number | null;
  longitude: number | null;
  onChange: (latitude: number, longitude: number) => void;
};

type MapLibreModule = typeof import("maplibre-gl");

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const SARENGA_BLOCK_CENTER: [number, number] = [87.0333, 22.7667];
let workerConfigured = false;

export default function SchemeMapPicker({ latitude, longitude, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const maplibreRef = useRef<MapLibreModule | null>(null);
  const currentRef = useRef({ latitude, longitude, onChange });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  currentRef.current = { latitude, longitude, onChange };

  useEffect(() => {
    let cancelled = false;
    let loaded = false;

    async function createMap() {
      try {
        const maplibre = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;
        maplibreRef.current = maplibre;
        if (!workerConfigured) {
          maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
          workerConfigured = true;
        }

        const current = currentRef.current;
        const hasPoint = Number.isFinite(current.latitude) && Number.isFinite(current.longitude);
        const center: [number, number] = hasPoint
          ? [current.longitude as number, current.latitude as number]
          : SARENGA_BLOCK_CENTER;
        const map = new maplibre.Map({
          container: containerRef.current,
          style: STYLE_URL,
          center,
          zoom: hasPoint ? 14 : 10,
          attributionControl: { compact: true },
        });
        mapRef.current = map;
        map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");

        function placePin(lat: number, lng: number) {
          if (!markerRef.current) {
            markerRef.current = new maplibre.Marker({ color: "#c86443", draggable: true }).addTo(map);
            markerRef.current.on("dragend", () => {
              const point = markerRef.current?.getLngLat();
              if (point) currentRef.current.onChange(point.lat, point.lng);
            });
          }
          markerRef.current.setLngLat([lng, lat]);
        }

        map.on("load", () => {
          if (cancelled) return;
          loaded = true;
          setLoading(false);
          setError(false);
          const latest = currentRef.current;
          if (Number.isFinite(latest.latitude) && Number.isFinite(latest.longitude)) {
            placePin(latest.latitude as number, latest.longitude as number);
          }
        });
        map.on("click", (event) => {
          const { lat, lng } = event.lngLat;
          placePin(lat, lng);
          currentRef.current.onChange(lat, lng);
        });
        map.on("error", (event) => {
          if (!loaded && !cancelled) {
            console.warn("OpenFreeMap could not be loaded", event.error);
            setError(true);
            setLoading(false);
          }
        });
      } catch (mapError) {
        if (!cancelled) {
          console.error("Scheme location map could not be initialized", mapError);
          setError(true);
          setLoading(false);
        }
      }
    }

    void createMap();
    return () => {
      cancelled = true;
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      maplibreRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const maplibre = maplibreRef.current;
    if (!map || !maplibre) return;
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      if (!markerRef.current) {
        markerRef.current = new maplibre.Marker({ color: "#c86443", draggable: true }).addTo(map);
        markerRef.current.on("dragend", () => {
          const point = markerRef.current?.getLngLat();
          if (point) currentRef.current.onChange(point.lat, point.lng);
        });
      }
      markerRef.current.setLngLat([longitude as number, latitude as number]);
      map.easeTo({ center: [longitude as number, latitude as number], duration: 250 });
    } else {
      markerRef.current?.remove();
      markerRef.current = null;
    }
  }, [latitude, longitude]);

  return (
    <div className="scheme-map-picker">
      <div className="scheme-map-canvas" ref={containerRef} aria-label="Choose the scheme location on the map" />
      {loading && <div className="scheme-map-overlay" role="status">Loading OpenFreeMap…</div>}
      {error && <div className="scheme-map-overlay scheme-map-error" role="alert">Map unavailable. You can still enter the latitude and longitude above.</div>}
      <div className="scheme-map-attribution">OpenFreeMap © OpenMapTiles · © OpenStreetMap</div>
    </div>
  );
}
