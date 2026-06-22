"use client";

import React, { useEffect, useRef } from "react";

export interface FlowVizProps {
  flowRate: number;
  current: number;
  discharge: number;
  pumpStatus: boolean;
  voltage: number;
  pressure: number;
  deviceId: string;
}

export default function PumpVisualization({
  flowRate,
  current,
  discharge,
  pumpStatus,
  voltage,
  pressure,
  deviceId,
}: FlowVizProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const prevStatusRef = useRef<boolean>(pumpStatus);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = pumpStatus;

    if (pumpStatus) {
      if (!prevStatus) {
        // User just turned ON → start from 2s (skip no-water beginning)
        video.currentTime = 2;
      }
      video.play().catch(() => {});
    } else {
      // Pump OFF → stop immediately at 0s
      video.pause();
      video.currentTime = 0;
    }
  }, [pumpStatus]);

  // On every loop restart → jump to 2s so no-water beginning is skipped
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      // When video is near end (last 0.3s), jump to 2s for seamless loop
      if (video.duration && video.currentTime >= video.duration - 0.3) {
        video.currentTime = 2;
      }
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    return () => video.removeEventListener("timeupdate", handleTimeUpdate);
  }, []);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-sky-200 shadow-xl">

      {/* VIDEO */}
      <video
        ref={videoRef}
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
        // No loop attr — we handle loop manually via timeupdate to skip 0-2s
      >
        <source src="/tubewell1.mp4" type="video/mp4" />
      </video>

      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-br from-black/10 via-transparent to-black/20 z-10" />

      {/* Content */}
      <div className="relative z-20 w-full h-full">

        {/* Pump OFF overlay */}
        {!pumpStatus && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 border border-red-500/50">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-red-500" />
                <span className="text-white font-bold text-sm">PUMP STOPPED</span>
              </div>
            </div>
          </div>
        )}

        {/* Flow Rate badge */}
        {pumpStatus && (
          <div className="absolute top-3 right-3 bg-black/50 backdrop-blur-sm rounded-lg border border-sky-400/60 px-3 py-1.5">
            <div className="text-sky-300 text-[10px] font-semibold">FLOW RATE</div>
            <div className="text-white text-sm font-bold">{Math.round(flowRate)} LPM</div>
          </div>
        )}

        {/* Device ID badge */}
        <div className="absolute bottom-3 left-3 bg-white/15 backdrop-blur-md rounded-xl border border-sky-400 px-4 py-2 shadow-xl">
          <div className="text-sky-300 text-xs font-bold tracking-wide">{deviceId}</div>
          <div className="text-blue-100 text-[10px] mt-0.5">
            {Math.round(voltage)}V • {current.toFixed(1)}A • {pressure.toFixed(1)}Bar
          </div>
        </div>

        {/* Status badge */}
        <div className={`absolute bottom-3 right-3 bg-white/15 backdrop-blur-md rounded-xl border px-4 py-2 shadow-xl flex items-center gap-2
          ${pumpStatus ? "border-emerald-400" : "border-red-400"}`}>
          <div className={`w-2.5 h-2.5 rounded-full ${pumpStatus ? "bg-emerald-500 animate-pulse" : "bg-red-500"}`} />
          <span className="text-white text-xs font-bold">{pumpStatus ? "RUNNING" : "STOPPED"}</span>
          <span className="text-gray-200 text-[10px]">• {Math.round(discharge)} LPM</span>
        </div>
      </div>
    </div>
  );
}