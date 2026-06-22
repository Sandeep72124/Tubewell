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

// Card with straight vertical or horizontal line
function Card({
  x, y, label, value, unit,
  lineDir, // "down" | "up" | "left" | "right"
  lineLen = 60,
}: {
  x: number; y: number;
  label: string; value: string; unit: string;
  lineDir: "down" | "up" | "left" | "right";
  lineLen?: number;
}) {
  const W = 150;
  const H = 54;

  // Line start = card edge center based on direction
  let lx1: number, ly1: number, lx2: number, ly2: number;
  switch (lineDir) {
    case "down":
      lx1 = x + W / 2; ly1 = y + H;
      lx2 = lx1;       ly2 = ly1 + lineLen;
      break;
    case "up":
      lx1 = x + W / 2; ly1 = y;
      lx2 = lx1;       ly2 = ly1 - lineLen;
      break;
    case "right":
      lx1 = x + W;     ly1 = y + H / 2;
      lx2 = lx1 + lineLen; ly2 = ly1;
      break;
    case "left":
    default:
      lx1 = x;         ly1 = y + H / 2;
      lx2 = lx1 - lineLen; ly2 = ly1;
      break;
  }

  return (
    <g>
      {/* Straight connector line */}
      <line
        x1={lx1} y1={ly1} x2={lx2} y2={ly2}
        stroke="#22c55e" strokeWidth="1.4"
        opacity="0.75"
      />
      {/* Sensor dot at end of line */}
      <circle cx={lx2} cy={ly2} r="4" fill="#22c55e" opacity="0.9" />
      <circle cx={lx2} cy={ly2} r="8" fill="#22c55e" opacity="0.18" />

      {/* Card shadow */}
      <rect x={x+3} y={y+3} width={W} height={H} rx="5"
        fill="#000" opacity="0.45" />
      {/* Card body */}
      <rect x={x} y={y} width={W} height={H} rx="5"
        fill="#0d2137" fillOpacity="0.96"
        stroke="#1a3a5c" strokeWidth="1.2" />

      {/* Label */}
      <text x={x+10} y={y+17}
        fill="#9ca3af" fontSize="9" fontWeight="700"
        fontFamily="'Arial','Inter',sans-serif"
        letterSpacing="0.9">
        {label.toUpperCase()}
      </text>

      {/* Value */}
      <text x={x+10} y={y+42}
        fill="#22c55e" fontSize="22" fontWeight="800"
        fontFamily="'Arial','Inter',sans-serif">
        {value}
        <tspan fill="#9ca3af" fontSize="11" fontWeight="500"> {unit}</tspan>
      </text>
    </g>
  );
}

export default function PumpVisualization({
  flowRate, current, discharge, pumpStatus, voltage, pressure, deviceId,
}: FlowVizProps) {
  const f = (v: number, d = 1) => Number(v).toFixed(d);

  const videoRef = useRef<HTMLVideoElement>(null);
  const prevStatusRef = useRef<boolean>(pumpStatus);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const prev = prevStatusRef.current;
    prevStatusRef.current = pumpStatus;
    if (pumpStatus) {
      if (!prev) video.currentTime = 2;
      video.play().catch(() => {});
    } else {
      video.pause();
      video.currentTime = 0;
    }
  }, [pumpStatus]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onTime = () => {
      if (video.duration && video.currentTime >= video.duration - 0.3)
        video.currentTime = 2;
    };
    video.addEventListener("timeupdate", onTime);
    return () => video.removeEventListener("timeupdate", onTime);
  }, []);

  const motorTemp = pumpStatus ? (42 + current * 1.3).toFixed(1) : "28.0";

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden">
      <video
        ref={videoRef}
        muted
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
        style={{ objectPosition: "center 42%" }}
      >
        <source src="/tubewelll.mp4" type="video/mp4" />
        <img src="/tubewell1.jpg" alt="Tubewell" className="w-full h-full object-cover" />
      </video>
      <div className="absolute inset-0 bg-black/10" />

      {/*
        ═══════════════════════════════════════════════════════════
        tubewell.jpg / tubewell1.mp4 layout (viewBox 1024×640):

        Blue motor body:      x≈265-432, y≈252-388
        Motor top-center:     x≈348,     y≈252
        Motor right-side:     x≈432,     y≈320

        Yellow coupling:      x≈432-495, y≈280-348
        Coupling top-center:  x≈463,     y≈280

        Blue pump body:       x≈495-678, y≈258-378
        Flow meter sensor:    x≈720,     y≈345   (on outlet pipe)

        Vertical pipe top:    x≈628,     y≈18
        Pressure gauge:       x≈628,     y≈218   (on vertical pipe)

        CARD PLACEMENT (matching reference SCADA image):
        1. Motor Current  → card ABOVE motor top, line goes DOWN to motor top
        2. Discharge Pres → card ABOVE gauge, line goes DOWN to gauge
        3. Motor Temp     → card LEFT of motor, line goes RIGHT to motor body
        4. Pump Vibration → card ABOVE coupling, line goes DOWN to coupling top
        5. Flow Rate      → card LEFT of sensor, line goes RIGHT to flow meter
        ═══════════════════════════════════════════════════════════
      */}
      <svg
        viewBox="0 0 1024 640"
        className="relative w-full h-full"
        preserveAspectRatio="xMidYMid meet"
      >

        {/* ══ 1. MOTOR CURRENT
                Card above motor top-center
                Line: straight DOWN → motor top
        ══ */}
        <Card
          x={273} y={100}
          label="Motor Current"
          value={f(current, 1)} unit="A"
          lineDir="down"
          lineLen={100}
        />

        {/* ══ 2. DISCHARGE PRESSURE
                Card left of gauge, L-shape line → gauge face
                Like reference image exactly
        ══ */}
        {/* L-shape: card right edge → right to gauge x, then down to gauge center */}
        <line x1={570} y1={62} x2={635} y2={62}
          stroke="#22c55e" strokeWidth="1.4" opacity="0.75" />
        <circle cx={635} cy={62} r="4" fill="#22c55e" opacity="0.9" />
        <circle cx={635} cy={62} r="8" fill="#22c55e" opacity="0.18" />

        {/* Card */}
        <rect x={423} y={38} width={150} height={54} rx="5"
          fill="#000" opacity="0.45" />
        <rect x={420} y={35} width={150} height={54} rx="5"
          fill="#0d2137" fillOpacity="0.96"
          stroke="#1a3a5c" strokeWidth="1.2" />
        <text x={430} y={52}
          fill="#9ca3af" fontSize="9" fontWeight="700"
          fontFamily="'Arial','Inter',sans-serif" letterSpacing="0.9">
          DISCHARGE PRESSURE
        </text>
        <text x={430} y={77}
          fill="#22c55e" fontSize="22" fontWeight="800"
          fontFamily="'Arial','Inter',sans-serif">
          {f(pressure, 2)}
          <tspan fill="#9ca3af" fontSize="11" fontWeight="500"> bar</tspan>
        </text>



        {/* ══ 4. PUMP VIBRATION
                Card above coupling center
                Line: straight DOWN → yellow coupling top
        ══ */}
        <Card
          x={490} y={135}
          label="Motor Temp."
          value={motorTemp} unit="°C"
          lineDir="down"
          lineLen={85}
        />

        {/* ══ 5. FLOW RATE
                Card above outlet pipe exit (right side)
                Line: straight DOWN → pipe exit top
        ══ */}
        <Card
          x={780} y={135}
          label="Flow Rate"
          value={f(flowRate, 1)} unit="m³/h"
          lineDir="down"
          lineLen={85}
        />

        {/* ══ PUMP STATUS BAR — bottom center ══ */}
        <g>
          <rect x={323} y={575} width={322} height={48} rx="7"
            fill="#000" opacity="0.4" />
          <rect x={320} y={572} width={322} height={48} rx="7"
            fill="#0d2137" fillOpacity="0.96"
            stroke={pumpStatus ? "#22c55e" : "#ef4444"} strokeWidth="1.5" />
          <rect x={320} y={580} width="3" height={32} rx="1.5"
            fill={pumpStatus ? "#22c55e" : "#ef4444"} />
          <circle cx={344} cy={597} r="5.5"
            fill={pumpStatus ? "#22c55e" : "#ef4444"}>
            {pumpStatus && (
              <animate attributeName="opacity"
                values="1;0.25;1" dur="1.2s" repeatCount="indefinite" />
            )}
          </circle>
          <text x={358} y={589} fill="#6b7280" fontSize="8.5" fontWeight="700"
            fontFamily="'Arial',sans-serif" letterSpacing="1.1">
            PUMP STATUS
          </text>
          <text x={358} y={609} fill="#22c55e" fontSize="17" fontWeight="800"
            fontFamily="'Arial',sans-serif">
            {pumpStatus ? "RUNNING" : "STOPPED"}
            <tspan fill="#4b5563" fontSize="10.5" fontWeight="400">  ·  {deviceId}</tspan>
          </text>
        </g>

        {/* DEVICE ID — bottom left */}
        <g>
          <rect x={23} y={575} width={163} height={48} rx="7"
            fill="#000" opacity="0.4" />
          <rect x={20} y={572} width={163} height={48} rx="7"
            fill="#0d2137" fillOpacity="0.96"
            stroke="#1e3a5f" strokeWidth="1" />
          <rect x={20} y={580} width="3" height={32} rx="1.5" fill="#38bdf8" />
          <text x={32} y={589} fill="#6b7280" fontSize="8.5" fontWeight="700"
            fontFamily="'Arial',sans-serif" letterSpacing="1.1">
            DEVICE ID
          </text>
          <text x={32} y={609} fill="#38bdf8" fontSize="15" fontWeight="800"
            fontFamily="monospace">
            {deviceId}
          </text>
        </g>

        {/* LIVE BADGE — top right */}
        <g>
          <rect x={912} y={17} width={92} height={32} rx="16"
            fill={pumpStatus ? "#14532d" : "#7f1d1d"} fillOpacity="0.96"
            stroke={pumpStatus ? "#22c55e" : "#ef4444"} strokeWidth="1.3" />
          <circle cx={932} cy={33} r="5" fill={pumpStatus ? "#22c55e" : "#ef4444"}>
            {pumpStatus && (
              <animate attributeName="opacity" values="1;0.3;1" dur="1s" repeatCount="indefinite" />
            )}
          </circle>
          <text x={944} y={38} fill="#fff" fontSize="12" fontWeight="800"
            fontFamily="'Arial',sans-serif">
            {pumpStatus ? "LIVE" : "OFF"}
          </text>
        </g>



      </svg>
    </div>
  );
}