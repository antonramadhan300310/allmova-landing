"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  BEACON_STATUS_COLOR,
  BEACON_TRACK_COLOR,
  type BeaconLatLng,
  type BeaconStatus,
} from "@/lib/beacon";

const TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
const LABEL_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.esri.com/">Esri</a>, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

type BeaconMapProps = {
  trackPoints: BeaconLatLng[];
  plannedRoute: BeaconLatLng[];
  current: BeaconLatLng | null;
  status: BeaconStatus;
  recenterKey: number;
  className?: string;
};

function currentMarkerIcon(status: BeaconStatus) {
  const color = BEACON_STATUS_COLOR[status];
  return L.divIcon({
    className: "beacon-marker",
    html: `<span class="beacon-marker-ring" style="--beacon-color:${color}"></span><span class="beacon-marker-dot" style="--beacon-color:${color}"></span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

export default function BeaconMap({
  trackPoints,
  plannedRoute,
  current,
  status,
  recenterKey,
  className = "",
}: BeaconMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const trackRef = useRef<L.Polyline | null>(null);
  const routeRef = useRef<L.Polyline | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const markerStatusRef = useRef<BeaconStatus | null>(null);
  const fitDoneRef = useRef(false);
  const currentRef = useRef<BeaconLatLng | null>(current);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    const map = L.map(container, {
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
      worldCopyJump: true,
    }).setView([-2.5, 118], 5);

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTRIBUTION,
      minZoom: 3,
      maxZoom: 19,
    }).addTo(map);
    L.tileLayer(LABEL_TILE_URL, {
      minZoom: 3,
      maxZoom: 19,
      opacity: 0.9,
    }).addTo(map);
    L.control.attribution({ position: "topleft", prefix: false }).addTo(map);

    mapRef.current = map;
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      trackRef.current = null;
      routeRef.current = null;
      markerRef.current = null;
      markerStatusRef.current = null;
      fitDoneRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (plannedRoute.length < 2) {
      routeRef.current?.remove();
      routeRef.current = null;
      return;
    }
    if (routeRef.current) {
      routeRef.current.setLatLngs(plannedRoute);
      return;
    }
    routeRef.current = L.polyline(plannedRoute, {
      color: "#94A3B8",
      weight: 2,
      opacity: 0.55,
      dashArray: "6 10",
      lineCap: "round",
      interactive: false,
    }).addTo(map);
  }, [plannedRoute]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (trackPoints.length < 2) {
      trackRef.current?.remove();
      trackRef.current = null;
      return;
    }
    if (trackRef.current) {
      trackRef.current.setLatLngs(trackPoints);
      return;
    }
    trackRef.current = L.polyline(trackPoints, {
      color: BEACON_TRACK_COLOR,
      weight: 4,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round",
      interactive: false,
    }).addTo(map);
  }, [trackPoints]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!current) {
      markerRef.current?.remove();
      markerRef.current = null;
      markerStatusRef.current = null;
      return;
    }

    if (markerRef.current) {
      markerRef.current.setLatLng(current);
      if (markerStatusRef.current !== status) {
        markerRef.current.setIcon(currentMarkerIcon(status));
        markerStatusRef.current = status;
      }
      return;
    }

    markerRef.current = L.marker(current, {
      icon: currentMarkerIcon(status),
      keyboard: false,
      zIndexOffset: 1000,
    }).addTo(map);
    markerStatusRef.current = status;
  }, [current, status]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitDoneRef.current) return;

    const points = [
      ...plannedRoute,
      ...trackPoints,
      ...(current ? [current] : []),
    ];
    if (points.length === 0) return;

    if (points.length === 1) {
      map.setView(points[0], 15);
    } else {
      map.fitBounds(L.latLngBounds(points), {
        paddingTopLeft: [36, 36],
        paddingBottomRight: [36, 260],
        maxZoom: 16,
      });
    }
    fitDoneRef.current = true;
  }, [plannedRoute, trackPoints, current]);

  useEffect(() => {
    const map = mapRef.current;
    const target = currentRef.current;
    if (!map || !target || recenterKey <= 0) return;

    const zoom = Math.max(map.getZoom(), 15);
    // Keep the pulse above the stats card instead of behind it.
    const center = map.unproject(map.project(target, zoom).add([0, 120]), zoom);
    map.flyTo(center, zoom, { duration: 0.7 });
  }, [recenterKey]);

  return <div ref={containerRef} className={className} />;
}
