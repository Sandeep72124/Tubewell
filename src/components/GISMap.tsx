"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Wifi, WifiOff, Droplets, Zap, Activity, RefreshCw } from "lucide-react";

interface DeviceMapData {
  deviceId: string;
  name: string;
  district: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  isOnline: boolean;
  pumpStatus: boolean;
  flowRate: number;
  voltage: number;
  lastSeen: string | null;
}

interface GISMapProps {
  currentDeviceId: string;
  currentLat: number | null;
  currentLng: number | null;
  currentName: string;
  currentDistrict: string | null;
  isOnline: boolean;
  pumpStatus: boolean;
  flowRate: number | null;
  voltage: number | null;
  pressure: number | null;
  current: number | null;
  organizationId?: string;
}

export default function GISMap({
  currentDeviceId, currentLat, currentLng, currentName,
  currentDistrict, isOnline, pumpStatus, flowRate, voltage, pressure, current,
}: GISMapProps) {
  const mapRef      = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const markersRef  = useRef<any[]>([]);

  const [allDevices,      setAllDevices]      = useState<DeviceMapData[]>([]);
  const [selectedDevice,  setSelectedDevice]  = useState<DeviceMapData | null>(null);
  const [viewMode,        setViewMode]        = useState<"satellite" | "street">("satellite");
  const [loading,         setLoading]         = useState(true);
  const [mapReady,        setMapReady]        = useState(false);

  // ── Fetch all devices ──────────────────────────────────────
  const fetchAllDevices = async () => {
    try {
      const res = await fetch("/api/tubewell/all-devices");
      if (!res.ok) return;
      const data = await res.json();
      setAllDevices(data.devices ?? []);
    } catch {
      // Fallback — show at least current device
      if (currentLat && currentLng) {
        setAllDevices([{
          deviceId:  currentDeviceId,
          name:      currentName,
          district:  currentDistrict,
          location:  null,
          latitude:  currentLat,
          longitude: currentLng,
          isOnline,
          pumpStatus,
          flowRate:  flowRate ?? 0,
          voltage:   voltage ?? 0,
          lastSeen:  null,
        }]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAllDevices(); }, [currentDeviceId]);

  // ── Init Leaflet map ───────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    const initMap = async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");

      const centerLat = currentLat ?? 25.0961;
      const centerLng = currentLng ?? 85.3131;

      const map = L.map(mapRef.current!, {
        center: [centerLat, centerLng],
        zoom: 14,
        zoomControl: true,
      });

      // Satellite tile layer (Esri)
      const satelliteLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Tiles © Esri", maxZoom: 19 }
      );

      // Street tile layer (OSM)
      const streetLayer = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        { attribution: "© OpenStreetMap contributors", maxZoom: 19 }
      );

      satelliteLayer.addTo(map);

      // Layer control
      L.control.layers(
        { "🛰 Satellite": satelliteLayer, "🗺 Street": streetLayer },
        {},
        { position: "topright" }
      ).addTo(map);

      mapInstance.current = map;
      setMapReady(true);
    };

    initMap();

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, []);

  // ── Add / update markers when devices load ─────────────────
  useEffect(() => {
    if (!mapReady || !mapInstance.current) return;

    const addMarkers = async () => {
      const L = (await import("leaflet")).default;
      const map = mapInstance.current;

      // Clear old markers
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      const devices = allDevices.length > 0 ? allDevices : (
        currentLat && currentLng ? [{
          deviceId: currentDeviceId, name: currentName,
          district: currentDistrict, location: null,
          latitude: currentLat, longitude: currentLng,
          isOnline, pumpStatus, flowRate: flowRate ?? 0,
          voltage: voltage ?? 0, lastSeen: null,
        }] : []
      );

      devices.forEach((dev) => {
        if (!dev.latitude || !dev.longitude) return;

        const isCurrentDevice = dev.deviceId === currentDeviceId;

        // Custom marker HTML
        const markerColor = dev.isOnline
          ? (dev.pumpStatus ? "#22c55e" : "#f59e0b")
          : "#ef4444";

        const markerSize = isCurrentDevice ? 40 : 32;

        const iconHtml = `
          <div style="
            width:${markerSize}px; height:${markerSize}px;
            background:${markerColor};
            border: 3px solid #fff;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            box-shadow: 0 3px 10px rgba(0,0,0,0.4);
            ${isCurrentDevice ? "outline: 3px solid #3b82f6; outline-offset: 2px;" : ""}
          ">
            <div style="
              transform: rotate(45deg);
              width:100%; height:100%;
              display:flex; align-items:center; justify-content:center;
              font-size:${isCurrentDevice ? 16 : 13}px;
            ">💧</div>
          </div>
        `;

        const icon = L.divIcon({
          html: iconHtml,
          className: "",
          iconSize: [markerSize, markerSize],
          iconAnchor: [markerSize / 2, markerSize],
          popupAnchor: [0, -markerSize],
        });

        const marker = L.marker([dev.latitude, dev.longitude], { icon });

        // Popup content
        const popupContent = `
          <div style="font-family:Inter,sans-serif; min-width:200px;">
            <div style="background:${isCurrentDevice ? "#0ea5e9" : "#1e293b"};color:#fff;padding:8px 12px;border-radius:6px 6px 0 0;margin:-8px -8px 8px -8px;">
              <div style="font-weight:700;font-size:13px;">${dev.deviceId}</div>
              <div style="font-size:11px;opacity:0.85;">${dev.name}</div>
            </div>
            <div style="padding:0 4px;">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <span style="color:#64748b;font-size:11px;">Status</span>
                <span style="font-weight:700;font-size:11px;color:${dev.isOnline ? "#16a34a" : "#dc2626"}">
                  ${dev.isOnline ? "● Online" : "● Offline"}
                </span>
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <span style="color:#64748b;font-size:11px;">Pump</span>
                <span style="font-weight:700;font-size:11px;color:${dev.pumpStatus ? "#16a34a" : "#dc2626"}">
                  ${dev.pumpStatus ? "Running" : "Stopped"}
                </span>
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <span style="color:#64748b;font-size:11px;">Flow Rate</span>
                <span style="font-weight:600;font-size:11px;">${Math.round(dev.flowRate)} LPM</span>
              </div>
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                <span style="color:#64748b;font-size:11px;">Voltage</span>
                <span style="font-weight:600;font-size:11px;">${Math.round(dev.voltage)}V</span>
              </div>
              ${dev.district ? `<div style="display:flex;justify-content:space-between;">
                <span style="color:#64748b;font-size:11px;">District</span>
                <span style="font-weight:600;font-size:11px;">${dev.district}</span>
              </div>` : ""}
              <div style="margin-top:8px;padding:4px 8px;background:#f1f5f9;border-radius:4px;font-size:10px;color:#475569;text-align:center;">
                ${dev.latitude.toFixed(5)}, ${dev.longitude.toFixed(5)}
              </div>
            </div>
          </div>
        `;

        marker.bindPopup(popupContent, { maxWidth: 240 });

        marker.on("click", () => setSelectedDevice(dev));
        marker.addTo(map);
        markersRef.current.push(marker);

        // Auto-open popup for current device
        if (isCurrentDevice) {
          setTimeout(() => marker.openPopup(), 500);
        }
      });

      // Fit bounds if multiple devices
      if (devices.filter((d) => d.latitude && d.longitude).length > 1) {
        const bounds = devices
          .filter((d) => d.latitude && d.longitude)
          .map((d) => [d.latitude!, d.longitude!] as [number, number]);
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      }
    };

    addMarkers();
  }, [mapReady, allDevices, currentDeviceId]);

  // ── Stats bar ─────────────────────────────────────────────
  const onlineCount  = allDevices.filter((d) => d.isOnline).length;
  const runningCount = allDevices.filter((d) => d.pumpStatus).length;
  const totalCount   = allDevices.length || 1;

  return (
    <div className="space-y-4">

      {/* ── Stats bar ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Total Devices</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{totalCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Online</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{onlineCount}</p>
          <p className="text-[10px] text-slate-500">{Math.round((onlineCount / totalCount) * 100)}%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Pumps Running</p>
          <p className="text-2xl font-bold text-sky-600 mt-1">{runningCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
          <p className="text-[10px] text-slate-500 uppercase font-semibold">Offline</p>
          <p className="text-2xl font-bold text-red-500 mt-1">{totalCount - onlineCount}</p>
        </div>
      </div>

      {/* ── Map + Sidebar layout ── */}
      <div className="flex flex-col lg:flex-row gap-4">

        {/* Map */}
        <div className="flex-1 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm" style={{ minHeight: 420 }}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-600" />
              <span className="text-sm font-bold text-slate-900">GIS Map View</span>
              <span className="text-[10px] bg-sky-100 text-sky-700 px-2 py-0.5 rounded-full font-semibold">SATELLITE</span>
            </div>
            <button onClick={fetchAllDevices} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 transition">
              <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
            </button>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-3 px-4 py-2 bg-slate-50 border-b border-slate-100 text-[10px] flex-wrap">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />Running</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />Online / Stopped</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />Offline</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />Current Device</span>
          </div>

          {/* Leaflet map container */}
          <div ref={mapRef} style={{ height: 420, width: "100%", zIndex: 0 }} />
        </div>

        {/* Device list sidebar */}
        <div className="w-full lg:w-72 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200">
            <span className="text-sm font-bold text-slate-900">All Devices</span>
            <span className="ml-2 text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-semibold">{totalCount}</span>
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: 480 }}>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : allDevices.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                <MapPin className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p>No devices with location data</p>
              </div>
            ) : allDevices.map((dev) => {
              const isCurrent = dev.deviceId === currentDeviceId;
              return (
                <div
                  key={dev.deviceId}
                  onClick={() => {
                    setSelectedDevice(dev);
                    if (dev.latitude && dev.longitude && mapInstance.current) {
                      mapInstance.current.setView([dev.latitude, dev.longitude], 16);
                      // Open popup for clicked device
                      const marker = markersRef.current.find((_, i) =>
                        allDevices[i]?.deviceId === dev.deviceId
                      );
                      marker?.openPopup();
                    }
                  }}
                  className={`flex items-start gap-3 px-4 py-3 border-b border-slate-100 cursor-pointer transition-colors
                    ${isCurrent ? "bg-sky-50" : "hover:bg-slate-50"}
                    ${selectedDevice?.deviceId === dev.deviceId ? "bg-sky-50 border-l-2 border-l-sky-500" : ""}`}
                >
                  {/* Status dot */}
                  <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0
                    ${dev.isOnline ? (dev.pumpStatus ? "bg-emerald-500" : "bg-amber-500") : "bg-red-500"}`} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className={`text-xs font-bold truncate ${isCurrent ? "text-sky-700" : "text-slate-900"}`}>
                        {dev.deviceId}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] bg-sky-100 text-sky-700 px-1.5 py-0.5 rounded-full font-bold shrink-0">YOU</span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 truncate">{dev.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[10px] font-semibold ${dev.isOnline ? "text-emerald-600" : "text-red-500"}`}>
                        {dev.isOnline ? "Online" : "Offline"}
                      </span>
                      <span className="text-[10px] text-slate-400">•</span>
                      <span className={`text-[10px] font-semibold ${dev.pumpStatus ? "text-sky-600" : "text-slate-400"}`}>
                        {dev.pumpStatus ? "Running" : "Stopped"}
                      </span>
                    </div>
                    {dev.district && (
                      <p className="text-[10px] text-slate-400 mt-0.5">{dev.district}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Selected device detail card ── */}
      {selectedDevice && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-sky-600" />
              <span className="text-sm font-bold text-slate-900">{selectedDevice.deviceId}</span>
              <span className="text-xs text-slate-500">{selectedDevice.name}</span>
            </div>
            <button onClick={() => setSelectedDevice(null)} className="text-slate-400 hover:text-slate-600 text-lg leading-none">×</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1.5 mb-1">
                {selectedDevice.isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-500" /> : <WifiOff className="w-3.5 h-3.5 text-red-500" />}
                <span className="text-[10px] text-slate-500 font-semibold">NETWORK</span>
              </div>
              <p className={`text-sm font-bold ${selectedDevice.isOnline ? "text-emerald-600" : "text-red-500"}`}>
                {selectedDevice.isOnline ? "Online" : "Offline"}
              </p>
            </div>
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1.5 mb-1">
                <Activity className="w-3.5 h-3.5 text-sky-500" />
                <span className="text-[10px] text-slate-500 font-semibold">PUMP</span>
              </div>
              <p className={`text-sm font-bold ${selectedDevice.pumpStatus ? "text-emerald-600" : "text-slate-500"}`}>
                {selectedDevice.pumpStatus ? "Running" : "Stopped"}
              </p>
            </div>
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1.5 mb-1">
                <Droplets className="w-3.5 h-3.5 text-blue-500" />
                <span className="text-[10px] text-slate-500 font-semibold">FLOW</span>
              </div>
              <p className="text-sm font-bold text-slate-900">{Math.round(selectedDevice.flowRate)} LPM</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-2.5">
              <div className="flex items-center gap-1.5 mb-1">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-[10px] text-slate-500 font-semibold">VOLTAGE</span>
              </div>
              <p className="text-sm font-bold text-slate-900">{Math.round(selectedDevice.voltage)}V</p>
            </div>
          </div>
          {selectedDevice.latitude && selectedDevice.longitude && (
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono">{selectedDevice.latitude.toFixed(6)}, {selectedDevice.longitude.toFixed(6)}</span>
              <a
                href={`https://www.google.com/maps?q=${selectedDevice.latitude},${selectedDevice.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto text-sky-600 font-semibold hover:underline"
              >
                Open in Maps →
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
