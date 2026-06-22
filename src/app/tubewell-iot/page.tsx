"use client";
import PumpVisualization from "@/components/PumpVisualization";
import GISMap from "@/components/GISMap";
import RemoteControl from "@/components/RemoteControl";
import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  Activity, Zap, Droplets, Clock, AlertTriangle,
  Wifi, WifiOff, Power, RotateCcw, TrendingUp,
  Gauge, Globe, Wrench, Map as MapIcon,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from "recharts";

interface LiveData {
  device: {
    deviceId: string;
    name: string;
    district: string | null;
    location: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  isOnline: boolean;
  latest: {
    flowRate: number | null;
    pressure: number | null;
    voltage: number | null;
    current: number | null;
    discharge: number | null;
    pumpStatus: boolean;
    rssi: number | null;
    timestamp: string;
  } | null;
  activeFaults: {
    id: string;
    faultType: string;
    description: string;
    severity: string;
    timestamp: string;
  }[];
  todayStats: { totalRunTime: string; avgFlowRate: number };
}

interface HistoricalPoint {
  label: string;
  flowRate: number;
  pressure: number;
  voltage: number;
  current: number;
  discharge: number;
}

interface HistoricalData {
  points: HistoricalPoint[];
  dailyAgg: { date: string; avgFlow: number; avgVoltage: number; maxCurrent: number }[];
}

const fmt = (v: number | null | undefined, unit = "", decimals = 1) =>
  v == null ? "—" : `${Number(v).toFixed(decimals)}${unit}`;

const faultColor = (s: string) =>
  s === "CRITICAL" ? "text-red-700 border-red-300 bg-red-50"
  : s === "WARNING" ? "text-amber-700 border-amber-300 bg-amber-50"
  : "text-sky-700 border-sky-300 bg-sky-50";

const timeAgo = (ts: string) => {
  const m = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ${m % 60}m ago`;
};

interface StatCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string; value: string; sub?: string; iconBg: string; iconColor: string;
}
function StatCard({ icon: Icon, label, value, sub, iconBg, iconColor }: StatCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start gap-2 sm:gap-3">
        <div className={`p-2 sm:p-2.5 rounded-lg ${iconBg} shrink-0`}>
          <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${iconColor}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] sm:text-[11px] font-semibold text-slate-500 uppercase tracking-wide truncate">{label}</p>
          <p className="text-lg sm:text-2xl font-bold mt-0.5 text-slate-900 truncate">{value}</p>
          {sub && <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">{sub}</p>}
        </div>
      </div>
    </div>
  );
}


// ─── SCADA Header Component ───────────────────────────────────
function SCADAHeader({
  deviceName, district, isOnline, onRefresh,
}: {
  deviceName: string;
  district: string;
  isOnline: boolean;
  onRefresh: () => void;
}) {
  const [now, setNow] = React.useState(new Date());

  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const dateStr = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

  return (
    <div className="bg-gradient-to-r from-[#0f2744] via-[#0a3d6b] to-[#0f2744] border-b border-sky-700/40 sticky top-0 z-30 shadow-xl">
      <div className="flex items-center justify-between px-3 sm:px-5 py-0" style={{ minHeight: 56 }}>

        {/* LEFT — Logo + Brand */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 py-2">
          <div className="flex flex-col items-center justify-center bg-white/10 border border-white/20 rounded-lg p-1.5 shrink-0">
            <Droplets className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-300" />
          </div>
          <div className="min-w-0">
            <div className="text-cyan-300 text-[9px] sm:text-[10px] font-bold tracking-[0.15em] uppercase">FRINSO SCADA</div>
            <div className="text-[8px] sm:text-[9px] text-sky-300/70 tracking-wider">Water Supply Monitoring</div>
          </div>
        </div>

        {/* CENTER — Title */}
        <div className="flex-1 text-center px-2 hidden sm:block">
          <div className="text-white text-xs sm:text-sm font-bold tracking-wide uppercase truncate">
            State Tubewells IoT Monitoring System
          </div>
          <div className="text-cyan-300/80 text-[9px] sm:text-[10px] tracking-widest mt-0.5">
            {deviceName} — {district} &nbsp;|&nbsp; Real Time Monitoring & Control
          </div>
        </div>
        {/* Mobile title */}
        <div className="flex-1 text-center px-2 sm:hidden">
          <div className="text-white text-[10px] font-bold uppercase truncate">State Tubewells IoT</div>
          <div className="text-sky-400 text-[8px] truncate">{deviceName}</div>
        </div>

        {/* RIGHT — Status + DateTime */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 py-2">
          {/* System status */}
          <div className="hidden sm:flex flex-col items-end gap-0.5">
            <div className="text-[9px] text-slate-400 uppercase tracking-wider">System Status</div>
            <div className={`text-[10px] font-bold px-2.5 py-0.5 rounded border
              ${isOnline
                ? "bg-emerald-400/20 border-emerald-400/60 text-emerald-300"
                : "bg-red-400/20 border-red-400/60 text-red-300"}`}>
              {isOnline ? "● NORMAL" : "● OFFLINE"}
            </div>
          </div>

          {/* Divider */}
          <div className="hidden sm:block w-px h-8 bg-white/10" />

          {/* Date + Time */}
          <div className="hidden sm:flex flex-col items-end gap-0.5">
            <div className="text-[10px] text-slate-200 font-semibold tracking-wide">{dateStr}</div>
            <div className="text-[11px] text-cyan-300 font-mono font-bold tracking-wider">{timeStr}</div>
          </div>

          {/* Mobile status dot */}
          <div className={`sm:hidden w-2 h-2 rounded-full ${isOnline ? "bg-emerald-500 animate-pulse" : "bg-red-500"}`} />

          {/* Refresh */}
          <button onClick={onRefresh}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 transition">
            <RotateCcw className="w-3.5 h-3.5 text-white/70" />
          </button>
        </div>
      </div>

      {/* Bottom accent line */}
      <div className="h-[2px] bg-gradient-to-r from-transparent via-cyan-400 via-40% to-transparent opacity-80" />
    </div>
  );
}

export default function TubewellDashboard() {
  const searchParams = useSearchParams();
  const deviceId = searchParams.get("deviceId") ?? "";

  const [liveData,      setLiveData]      = useState<LiveData | null>(null);
  const [historical,    setHistorical]    = useState<HistoricalData | null>(null);
  const [activeTab,     setActiveTab]     = useState<"live"|"performance"|"faults"|"map">("live");
  const [range,         setRange]         = useState<"1d"|"7d"|"30d">("7d");
  const [chartParam,    setChartParam]    = useState<"flowRate"|"pressure"|"voltage"|"current">("flowRate");
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string|null>(null);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"ON"|"OFF"|null>(null);
  const [lastUpdated,   setLastUpdated]   = useState<Date|null>(null);
  const [isManualOverride,  setIsManualOverride]  = useState(false);
  const [manualPumpStatus,  setManualPumpStatus]  = useState<boolean|null>(null);

  const fetchLive = useCallback(async () => {
    if (!deviceId) return;
    try {
      const res = await fetch(`/api/tubewell/live-status?deviceId=${encodeURIComponent(deviceId)}`);
      if (!res.ok) throw new Error(await res.text());
      setLiveData(await res.json());
      setLastUpdated(new Date());
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch");
    } finally { setLoading(false); }
  }, [deviceId]);

  const fetchHistorical = useCallback(async () => {
    if (!deviceId) return;
    try {
      const res = await fetch(`/api/tubewell/historical?deviceId=${encodeURIComponent(deviceId)}&range=${range}&parameter=${chartParam}`);
      if (!res.ok) return;
      setHistorical(await res.json());
    } catch {}
  }, [deviceId, range, chartParam]);

  useEffect(() => { fetchLive(); },       [fetchLive]);
  useEffect(() => { fetchHistorical(); }, [fetchHistorical]);
  useEffect(() => { const t = setInterval(fetchLive, 10000); return () => clearInterval(t); }, [fetchLive]);

  const sendCommand = async (action: "ON"|"OFF") => {
    setRemoteLoading(true);
    setConfirmAction(null);
    setIsManualOverride(true);
    setManualPumpStatus(action === "ON");
    try {
      const res = await fetch("/api/tubewell/remote-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId, action }),
      });
      if (!res.ok) throw new Error("Command failed");
      setTimeout(fetchLive, 3000);
    } catch {
      alert("Failed to send command");
      setIsManualOverride(false);
      setManualPumpStatus(null);
      setTimeout(fetchLive, 500);
    } finally { setRemoteLoading(false); }
  };

  const effectivePumpStatus = isManualOverride
    ? (manualPumpStatus ?? false)
    : (liveData?.latest?.pumpStatus ?? false);

  if (!deviceId) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="text-center">
        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
        <p className="text-lg font-semibold text-slate-700">No Device Selected</p>
        <p className="text-slate-500 text-sm mt-1">Add ?deviceId=YOUR_ID to the URL</p>
      </div>
    </div>
  );

  if (loading) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-slate-500 text-sm mt-3">Loading tubewell data...</p>
      </div>
    </div>
  );

  if (error || !liveData) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="text-center">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <p className="text-lg font-semibold text-slate-700">Failed to load device</p>
        <p className="text-slate-500 text-sm mt-1">{error}</p>
        <button onClick={fetchLive} className="mt-4 px-4 py-2 bg-sky-600 text-white rounded-lg text-sm">Retry</button>
      </div>
    </div>
  );

  const { device, isOnline, latest, activeFaults, todayStats } = liveData;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">

      {/* ── SCADA TOP BAR ── */}
      <SCADAHeader
        deviceName={device.name}
        district={device.district ?? device.location ?? deviceId}
        isOnline={isOnline}
        onRefresh={fetchLive}
      />

      {/* ── TABS ── */}
      <div className="bg-white border-b border-slate-200 px-2 sm:px-6 flex gap-0 sm:gap-1 overflow-x-auto scrollbar-none">
        {([
          { id: "live",        label: "Live Status",    shortLabel: "Live",   icon: Globe      },
          { id: "performance", label: "Performance",    shortLabel: "Charts", icon: TrendingUp },
          { id: "faults",      label: "Faults",         shortLabel: "Faults", icon: Wrench     },
          { id: "map",         label: "GIS Map",        shortLabel: "Map",    icon: MapIcon    },
        ] as const).map((tab) => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 sm:px-5 py-3 sm:py-3.5 text-xs sm:text-sm font-semibold border-b-2 transition whitespace-nowrap
              ${activeTab === tab.id ? "border-sky-600 text-sky-700" : "border-transparent text-slate-500 hover:text-slate-700"}`}>
            <tab.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="hidden sm:inline">{tab.label}</span>
            <span className="sm:hidden">{tab.shortLabel}</span>
            {tab.id === "faults" && activeFaults.length > 0 && (
              <span className="bg-red-500 text-white text-[9px] px-1 py-0.5 rounded-full font-bold">{activeFaults.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* ══════ LIVE TAB ══════ */}
      {activeTab === "live" && (
        <div className="p-3 sm:p-4 lg:p-6 space-y-4 sm:space-y-5 pb-20">

          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">LIVE STATUS OVERVIEW</h2>
            <span className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              LIVE
            </span>
          </div>

          {/* Stat Cards — 2 cols mobile, 4 cols desktop */}
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
            <StatCard icon={Droplets}      label="Flow Rate"      value={fmt(latest?.flowRate," LPM",0)}  sub="Current"       iconBg="bg-sky-100"     iconColor="text-sky-600" />
            <StatCard icon={Zap}           label="Voltage"        value={fmt(latest?.voltage,"V",0)}      sub="Supply"        iconBg="bg-amber-100"   iconColor="text-amber-600" />
            <StatCard icon={Activity}      label="Current Draw"   value={fmt(latest?.current,"A",1)}      sub="Motor Load"    iconBg="bg-purple-100"  iconColor="text-purple-600" />
            <StatCard icon={Gauge}         label="Pressure"       value={fmt(latest?.pressure," Bar",2)}  sub="Line Pressure" iconBg="bg-emerald-100" iconColor="text-emerald-600" />
            <StatCard icon={TrendingUp}    label="Discharge"      value={fmt(latest?.discharge," LPM",0)} sub="Cumulative"    iconBg="bg-blue-100"    iconColor="text-blue-600" />
            <StatCard icon={Clock}         label="Run Time"       value={todayStats.totalRunTime}          sub="Today"         iconBg="bg-orange-100"  iconColor="text-orange-600" />
            <StatCard icon={AlertTriangle} label="Active Faults"  value={String(activeFaults.length)}
              sub={activeFaults.length > 0 ? "Needs attention" : "All clear"}
              iconBg={activeFaults.length > 0 ? "bg-red-100" : "bg-emerald-100"}
              iconColor={activeFaults.length > 0 ? "text-red-600" : "text-emerald-600"} />
            <StatCard icon={Power}         label="Pump Status"
              value={effectivePumpStatus ? "Running" : "Stopped"}
              sub={latest ? timeAgo(latest.timestamp) : "No data"}
              iconBg={effectivePumpStatus ? "bg-emerald-100" : "bg-red-100"}
              iconColor={effectivePumpStatus ? "text-emerald-600" : "text-red-600"} />
          </div>

          {/* ── Pump Viz + Remote — stacked on mobile, side-by-side on desktop ── */}
          <div className="flex flex-col lg:flex-row gap-3 sm:gap-4">

            {/* Pump Visualization */}
            <div className="w-full lg:flex-[2] bg-gradient-to-br from-sky-50 to-blue-50 border border-sky-200 rounded-xl p-3 sm:p-4 shadow-sm">
              <div className="flex items-center justify-between mb-2 sm:mb-3">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wide">Real-Time Flow Visualization</h2>
                <span className="flex items-center gap-1 text-[10px] sm:text-[11px] text-emerald-600 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />LIVE
                </span>
              </div>
              {/* Height: 260px phone, 340px tablet, 420px desktop */}
              <div className="h-[320px] sm:h-[420px] lg:h-[520px]">
                <PumpVisualization
                  flowRate={latest?.flowRate ?? 0}
                  current={latest?.current ?? 0}
                  discharge={latest?.discharge ?? 0}
                  pumpStatus={effectivePumpStatus}
                  voltage={latest?.voltage ?? 0}
                  pressure={latest?.pressure ?? 0}
                  deviceId={deviceId}
                />
              </div>
            </div>

            {/* Remote Control with Scheduling */}
            <RemoteControl
              deviceId={deviceId}
              device={device}
              latest={latest}
              isOnline={isOnline}
              effectivePumpStatus={effectivePumpStatus}
              remoteLoading={remoteLoading}
              confirmAction={confirmAction}
              setConfirmAction={setConfirmAction}
              sendCommand={sendCommand}
              fmt={fmt}
            />
          </div>

          {/* Historical Trends */}
          {historical?.points && historical.points.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-sm">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 mb-3 uppercase tracking-wide">Historical Trends (Last 7 Days)</h2>
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={historical.points} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 9 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fill: "#64748b", fontSize: 9 }} width={35} />
                  <Tooltip contentStyle={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "10px" }} />
                  <Legend wrapperStyle={{ fontSize: "10px" }} />
                  <Line type="monotone" dataKey="voltage"   name="Power" stroke="#0ea5e9" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="discharge" name="Discharge" stroke="#1e40af" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Real-Time Fault Log — after historical */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-sm">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 mb-3 uppercase tracking-wide">Real-Time Fault Log</h2>
            <div className="space-y-2 max-h-48 sm:max-h-64 overflow-y-auto pr-1">
              {activeFaults.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-sm">
                  <Activity className="w-7 h-7 mx-auto mb-2 opacity-50" />
                  No active faults — System normal
                </div>
              ) : activeFaults.map((f) => (
                <div key={f.id} className={`border-l-4 rounded-r-lg px-3 py-2 ${faultColor(f.severity)}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{device.deviceId}</span>
                    <span className="text-[10px] opacity-70">{timeAgo(f.timestamp)}</span>
                  </div>
                  <p className="text-xs mt-0.5">{f.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Footer info — 1 col mobile, 3 col desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
              <p className="text-[10px] text-slate-500 uppercase font-semibold">Device Connectivity</p>
              <p className="text-sm font-bold text-slate-900 mt-1">4G <span className="text-emerald-600">({isOnline ? "Strong" : "Offline"})</span></p>
              <p className="text-xs text-slate-500 mt-0.5">Offline Storage: 3% Used</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
              <p className="text-[10px] text-slate-500 uppercase font-semibold">Cloud Status</p>
              <p className="text-sm font-bold text-emerald-600 mt-1">Secure · Redundant</p>
              <p className="text-xs text-slate-500 mt-0.5">MWRD API: <span className="text-emerald-600 font-semibold">Connected</span></p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
              <p className="text-[10px] text-slate-500 uppercase font-semibold">Device Location</p>
              <p className="text-sm font-bold text-slate-900 mt-1">{device.district ?? device.location ?? "—"}</p>
              {device.latitude && device.longitude && (
                <p className="text-xs text-slate-500 mt-0.5 font-mono">{device.latitude.toFixed(4)}, {device.longitude.toFixed(4)}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════ PERFORMANCE TAB ══════ */}
      {activeTab === "performance" && (
        <div className="p-3 sm:p-4 lg:p-6 space-y-4 pb-20">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex bg-white border border-slate-200 rounded-lg p-0.5 shadow-sm">
              {(["1d","7d","30d"] as const).map((r) => (
                <button key={r} onClick={() => setRange(r)}
                  className={`px-3 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition
                    ${range===r ? "bg-sky-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                  {r==="1d"?"24h":r==="7d"?"7 Days":"30 Days"}
                </button>
              ))}
            </div>
            <div className="flex bg-white border border-slate-200 rounded-lg p-0.5 shadow-sm">
              {(["flowRate","pressure","voltage","current"] as const).map((p) => (
                <button key={p} onClick={() => setChartParam(p)}
                  className={`px-2 sm:px-4 py-1.5 rounded-md text-xs font-semibold transition capitalize
                    ${chartParam===p ? "bg-purple-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}>
                  {p==="flowRate"?"Flow":p}
                </button>
              ))}
            </div>
            <button onClick={fetchHistorical} className="ml-auto p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 shadow-sm transition">
              <RotateCcw className="w-4 h-4 text-slate-600" />
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-5 shadow-sm">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 mb-4 uppercase tracking-wide">
              {chartParam==="flowRate"?"Flow Rate (LPM)":chartParam==="pressure"?"Pressure (Bar)":chartParam==="voltage"?"Voltage (V)":"Current (A)"}
              {" — "}{range==="1d"?"24 Hours":range==="7d"?"7 Days":"30 Days"}
            </h2>
            {historical?.points && historical.points.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={historical.points} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 9 }} interval="preserveStartEnd" />
                  <YAxis tick={{ fill: "#64748b", fontSize: 9 }} width={35} />
                  <Tooltip contentStyle={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "11px" }} />
                  <Line type="monotone" dataKey={chartParam} stroke="#0ea5e9" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-40 flex items-center justify-center text-slate-400 text-sm">No data</div>
            )}
          </div>

          {historical?.dailyAgg && historical.dailyAgg.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-5 shadow-sm">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 mb-4 uppercase tracking-wide">Daily Averages</h2>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={historical.dailyAgg} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fill: "#64748b", fontSize: 9 }} />
                  <YAxis tick={{ fill: "#64748b", fontSize: 9 }} width={35} />
                  <Tooltip contentStyle={{ background: "#fff", border: "1px solid #cbd5e1", borderRadius: "8px", fontSize: "11px" }} />
                  <Legend wrapperStyle={{ fontSize: "10px" }} />
                  <Bar dataKey="avgFlow"    name="Avg Flow (LPM)"  fill="#0ea5e9" radius={[4,4,0,0]} />
                  <Bar dataKey="maxCurrent" name="Max Current (A)" fill="#1e40af" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* ══════ FAULTS TAB ══════ */}
      {activeTab === "faults" && (
        <div className="p-3 sm:p-4 lg:p-6 space-y-4 pb-20">
          <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">Active Faults & Alerts</h2>
              <span className={`text-xs px-2 sm:px-3 py-1 rounded-full font-bold
                ${activeFaults.length > 0 ? "bg-red-100 text-red-700 border border-red-300" : "bg-emerald-100 text-emerald-700 border border-emerald-300"}`}>
                {activeFaults.length} Active
              </span>
            </div>
            {activeFaults.length === 0 ? (
              <div className="text-center py-10 text-slate-400">
                <Activity className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm font-semibold">No active faults</p>
                <p className="text-xs mt-1">System operating normally</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeFaults.map((f) => (
                  <div key={f.id} className={`border-l-4 rounded-r-xl p-3 sm:p-4 ${faultColor(f.severity)}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span className="text-xs sm:text-sm font-bold uppercase">{f.faultType.replace(/_/g," ")}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/70 font-bold">{f.severity}</span>
                        </div>
                        <p className="text-xs sm:text-sm mt-1.5">{f.description}</p>
                      </div>
                      <span className="text-[10px] whitespace-nowrap opacity-70">{timeAgo(f.timestamp)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-current/20 text-[10px] opacity-70">
                      <span>{new Date(f.timestamp).toLocaleString("en-IN")}</span>
                      <span className="font-mono">{device.deviceId}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            {[
              { label: "Low Voltage",   type: "LOW_VOLTAGE",        bg: "bg-amber-50",  text: "text-amber-700" },
              { label: "Overload",      type: "OVERLOAD",           bg: "bg-red-50",    text: "text-red-700" },
              { label: "Malfunction",   type: "DEVICE_MALFUNCTION", bg: "bg-orange-50", text: "text-orange-700" },
              { label: "Pump Switch",   type: "PUMP_SWITCHING",     bg: "bg-purple-50", text: "text-purple-700" },
            ].map((item) => (
              <div key={item.type} className={`${item.bg} border border-slate-200 rounded-xl p-3 sm:p-4 text-center shadow-sm`}>
                <p className={`text-2xl sm:text-3xl font-bold ${item.text}`}>
                  {activeFaults.filter((f) => f.faultType === item.type).length}
                </p>
                <p className="text-[10px] sm:text-xs text-slate-600 mt-1 font-semibold">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ══════ MAP TAB ══════ */}
      {activeTab === "map" && (
        <div className="p-3 sm:p-4 lg:p-6 pb-20">
          <GISMap
            currentDeviceId={deviceId}
            currentLat={device.latitude}
            currentLng={device.longitude}
            currentName={device.name}
            currentDistrict={device.district}
            isOnline={isOnline}
            pumpStatus={effectivePumpStatus}
            flowRate={latest?.flowRate ?? null}
            voltage={latest?.voltage ?? null}
            pressure={latest?.pressure ?? null}
            current={latest?.current ?? null}
          />
        </div>
      )}

      {/* ── FOOTER ── */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-3 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between text-[9px] sm:text-[11px] shadow-lg z-30">
        <span className="text-slate-500 hidden sm:block">Cloud: <span className="text-emerald-600 font-semibold">Secure</span></span>
        <span className="text-slate-500">MWRD: <span className={isOnline ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>{isOnline ? "Connected" : "Disconnected"}</span></span>
        <span className="text-slate-500">Device: <span className="text-sky-600 font-mono font-semibold">{deviceId}</span></span>
        <span className="hidden md:block text-slate-500">Role: <span className="text-slate-700 font-semibold">District Admin</span></span>
      </div>
    </div>
  );
}