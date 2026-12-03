"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { locations } from "@/data/locations";

interface MapProps {
  /** City slug to center on (city landing pages). Omit for the whole service area. */
  focusCity?: string;
  /** Height when used outside a sized container */
  height?: number | string;
}

const AREA_CENTER: [number, number] = [47.6, -122.25];

const DEFAULT_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || DEFAULT_TILE_URL;
const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

const escape = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function MapComponent({ focusCity, height = "100%" }: MapProps) {
  const mapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mapRef.current) return;
    const focus = focusCity ? locations.find((l) => l.city === focusCity) : undefined;

    const map = L.map(mapRef.current, {
      center: focus ? [focus.lat, focus.lng] : AREA_CENTER,
      zoom: focus ? 11 : 9,
      scrollWheelZoom: false,
      zoomSnap: 0.25,
      zoomControl: true,
      attributionControl: true,
    });

    // Free tiles, no API key (CARTO basemaps now require one). A different provider can be
    // set with NEXT_PUBLIC_MAP_TILE_URL / NEXT_PUBLIC_MAP_TILE_ATTRIBUTION.
    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: 19,
      // softer, light look that matches the site (see .esm-map-tiles in globals.css)
      className: TILE_URL === DEFAULT_TILE_URL ? "esm-map-tiles" : undefined,
    }).addTo(map);

    if (focus) {
      L.circle([focus.lat, focus.lng], {
        radius: 6500,
        color: "#10B981",
        weight: 2,
        dashArray: "8 6",
        fillColor: "#10B981",
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(map);
    }

    const pin = (active: boolean) =>
      L.divIcon({
        className: "",
        html: `<div style="width:${active ? 18 : 13}px;height:${active ? 18 : 13}px;background:${active ? "#047857" : "#10B981"};border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2.5px solid #fff;box-shadow:0 2px 8px rgba(16,185,129,.55)"></div>`,
        iconSize: active ? [18, 18] : [13, 13],
        iconAnchor: active ? [9, 18] : [7, 13],
        popupAnchor: [0, -16],
      });

    const bounds: [number, number][] = [];
    for (const loc of locations) {
      const active = loc.city === focusCity;
      bounds.push([loc.lat, loc.lng]);
      L.marker([loc.lat, loc.lng], { icon: pin(active), title: `Mobile detailing in ${loc.cityName}`, zIndexOffset: active ? 1000 : 0 })
        .addTo(map)
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:13px;min-width:150px">
            <strong style="color:#0A1428">${escape(loc.cityName)}, WA</strong>
            <div style="color:#6B7280;font-size:11px;margin:2px 0 6px">${escape(loc.county)} County</div>
            <a href="/locations/wa/${loc.city}" style="color:#047857;font-weight:700">Mobile detailing in ${escape(loc.cityName)} →</a>
          </div>`,
          { closeButton: false, maxWidth: 220 },
        );
    }
    // The container may not have its final size yet (lazy-loaded): measure on the next frame.
    const raf = requestAnimationFrame(() => {
      map.invalidateSize();
      if (!focus) map.fitBounds(bounds, { padding: [24, 24] });
    });

    return () => {
      cancelAnimationFrame(raf);
      map.remove();
    };
  }, [focusCity]);

  return <div ref={mapRef} role="region" aria-label="Service area map" style={{ width: "100%", height, zIndex: 1, borderRadius: "inherit" }} />;
}
