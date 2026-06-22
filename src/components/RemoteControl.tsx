// src/components/RemoteControl.tsx
// Drop-in replacement for Remote Control section in page.tsx
// Usage: <RemoteControl device={device} latest={latest} isOnline={isOnline}
//          effectivePumpStatus={effectivePumpStatus}
//          remoteLoading={remoteLoading} confirmAction={confirmAction}
//          setConfirmAction={setConfirmAction} sendCommand={sendCommand} />

"use client";

import React, { useEffect, useState,useRef } from "react";
import { Power, Clock, Plus, Trash2, Calendar, ChevronDown, ChevronUp } from "lucide-react";

interface Schedule {
  id: string;
  action: "ON" | "OFF";
  scheduledTime: string;
  repeatDays: string;
  label: string;
  lastRun: string | null;
}

interface Props {
  deviceId: string;
  device: { deviceId: string };
  latest: {
    flowRate: number | null; voltage: number | null; pressure: number | null;
    current: number | null; pumpStatus: boolean;
  } | null;
  isOnline: boolean;
  effectivePumpStatus: boolean;
  remoteLoading: boolean;
  confirmAction: "ON" | "OFF" | null;
  setConfirmAction: (v: "ON" | "OFF" | null) => void;
  sendCommand: (action: "ON" | "OFF") => void;
  fmt: (v: number | null | undefined, unit?: string, decimals?: number) => string;
}

const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const DAY_FULL   = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function RemoteControl({
  deviceId, device, latest, isOnline, effectivePumpStatus,
  remoteLoading, confirmAction, setConfirmAction, sendCommand, fmt,
}: Props) {
  const [schedules,      setSchedules]      = useState<Schedule[]>([]);
  const [showScheduler,  setShowScheduler]  = useState(false);
  const [schedLoading,   setSchedLoading]   = useState(false);
  const [newAction,      setNewAction]      = useState<"ON" | "OFF">("ON");
  const [newTime,        setNewTime]        = useState("06:00");
  const [newDays,        setNewDays]        = useState<number[]>([1, 2, 3, 4, 5]); // Mon-Fri
  const [newLabel,       setNewLabel]       = useState("");
  const [saving,         setSaving]         = useState(false);

  const fetchSchedules = async () => {
    try {
      const res = await fetch(`/api/tubewell/schedule?deviceId=${encodeURIComponent(deviceId)}`);
      if (!res.ok) return;
      const data = await res.json();
      setSchedules(data.schedules ?? []);
    } catch {}
  };

  useEffect(() => { fetchSchedules(); }, [deviceId]);
// Schedule auto-executor (client-side, runs every minute)
const schedulesRef = useRef<Schedule[]>([]);
useEffect(() => { schedulesRef.current = schedules; }, [schedules]);

useEffect(() => {
  const checkAndRun = () => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    const day  = now.getDay();

    for (const sch of schedulesRef.current) {
      if (sch.scheduledTime !== hhmm) continue;
      const days: number[] = JSON.parse(sch.repeatDays || "[]");
      if (days.length > 0 && !days.includes(day)) continue;
      console.log(`[Schedule Fire] ${sch.action} @ ${hhmm}`);
      sendCommand(sch.action as "ON" | "OFF");
      break;
    }
  };

  // Align to next minute boundary for accuracy
  const msToNextMinute = (60 - new Date().getSeconds()) * 1000;
  let interval: ReturnType<typeof setInterval>;
  
  const timeout = setTimeout(() => {
    checkAndRun(); // Run at minute boundary
    interval = setInterval(checkAndRun, 60000);
  }, msToNextMinute);

  return () => { clearTimeout(timeout); clearInterval(interval); };
}, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleDay = (d: number) =>
    setNewDays((prev) => prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]);

  const addSchedule = async () => {
    if (!newTime) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tubewell/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId,
          action: newAction,
          scheduledTime: newTime,
          repeatDays: JSON.stringify(newDays.sort()),
          label: newLabel || `${newAction} at ${newTime}`,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setNewLabel("");
      setShowScheduler(false);
      await fetchSchedules();
    } catch { alert("Failed to save schedule"); }
    finally { setSaving(false); }
  };

  const deleteSchedule = async (id: string) => {
    setSchedLoading(true);
    try {
      await fetch(`/api/tubewell/schedule?id=${id}`, { method: "DELETE" });
      await fetchSchedules();
    } catch {}
    finally { setSchedLoading(false); }
  };

  const parseDays = (raw: string): number[] => {
    try { return JSON.parse(raw); } catch { return []; }
  };

  return (
    <div className="w-full lg:flex-[1] bg-white border border-slate-200 rounded-xl p-3 sm:p-4 lg:p-5 shadow-sm flex flex-col gap-4">

      {/* ── Header ── */}
      <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wide">Remote Control</h2>

      {/* ── Device info ── */}
      <div className="grid grid-cols-2 sm:grid-cols-1 gap-x-3 gap-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
        {[
          { label: "ID",       value: device.deviceId,                  cls: "font-mono font-semibold text-[10px] sm:text-xs" },
          { label: "Status",   value: effectivePumpStatus ? "ON":"OFF", cls: effectivePumpStatus ? "text-emerald-600 font-bold" : "text-red-600 font-bold" },
          { label: "Voltage",  value: fmt(latest?.voltage, "V", 0),     cls: "font-semibold" },
          { label: "Pressure", value: fmt(latest?.pressure, " Bar", 2), cls: "font-semibold" },
          { label: "Current",  value: fmt(latest?.current, "A", 1),     cls: "font-semibold" },
          { label: "Flow",     value: fmt(latest?.flowRate, " LPM", 0), cls: "text-sky-600 font-semibold" },
          { label: "Network",  value: `4G ${isOnline?"Strong":"Weak"}`, cls: isOnline ? "text-emerald-600 font-semibold" : "text-amber-600 font-semibold" },
        ].map((row) => (
          <div key={row.label} className="flex justify-between items-center">
            <span className="text-slate-500">{row.label}</span>
            <span className={row.cls}>{row.value}</span>
          </div>
        ))}
      </div>

      {/* ── ON / OFF buttons ── */}
      <div className="flex gap-2 sm:gap-3">
        <button onClick={() => setConfirmAction("ON")} disabled={remoteLoading}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 sm:py-3 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition shadow-sm">
          <Power className="w-4 h-4" /> ON
        </button>
        <button onClick={() => setConfirmAction("OFF")} disabled={remoteLoading}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 sm:py-3 rounded-xl text-sm font-bold bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 transition shadow-sm">
          <Power className="w-4 h-4" /> OFF
        </button>
      </div>

      {/* Confirm dialog */}
      {confirmAction && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 sm:p-4">
          <p className="text-slate-700 mb-3 text-sm">
            Confirm <span className={confirmAction==="ON"?"text-emerald-700 font-bold":"text-red-700 font-bold"}>{confirmAction}</span> for {device.deviceId}?
          </p>
          <div className="flex gap-2">
            <button onClick={() => sendCommand(confirmAction)}
              className="flex-1 py-2 bg-sky-600 hover:bg-sky-700 rounded-lg text-white font-bold text-sm transition">✓ Confirm</button>
            <button onClick={() => setConfirmAction(null)}
              className="flex-1 py-2 bg-slate-200 hover:bg-slate-300 rounded-lg text-slate-700 font-semibold text-sm transition">Cancel</button>
          </div>
        </div>
      )}

      {remoteLoading && (
        <div className="flex items-center gap-2 text-xs text-sky-600">
          <div className="w-3 h-3 border border-sky-600 border-t-transparent rounded-full animate-spin" />
          Sending command...
        </div>
      )}

      {/* ── Status pill ── */}
      <div className={`flex items-center gap-2 px-3 py-2 rounded-lg ${effectivePumpStatus ? "bg-emerald-50" : "bg-red-50"}`}>
        <div className={`w-3 h-3 rounded-full shrink-0 ${effectivePumpStatus ? "bg-emerald-500 animate-pulse" : "bg-red-500"}`} />
        <span className={`text-sm font-bold ${effectivePumpStatus ? "text-emerald-700" : "text-red-700"}`}>
          {effectivePumpStatus ? "Pump Running" : "Pump Stopped"}
        </span>
      </div>

      {/* ════ SCHEDULING SECTION ════ */}
      <div className="border-t border-slate-200 pt-4">

        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-sky-600" />
            <span className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wide">Schedule</span>
            {schedules.length > 0 && (
              <span className="bg-sky-100 text-sky-700 text-[10px] px-1.5 py-0.5 rounded-full font-bold">{schedules.length}</span>
            )}
          </div>
          <button
            onClick={() => setShowScheduler((v) => !v)}
            className="flex items-center gap-1 text-xs text-sky-600 font-semibold hover:text-sky-800 transition">
            {showScheduler ? <><ChevronUp className="w-3.5 h-3.5" />Hide</> : <><Plus className="w-3.5 h-3.5" />Add</>}
          </button>
        </div>

        {/* Add schedule form */}
        {showScheduler && (
          <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 sm:p-4 mb-3 space-y-3">
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">New Schedule</p>

            {/* Action + Time row */}
            <div className="flex gap-2">
              <div className="flex gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
                <button onClick={() => setNewAction("ON")}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${newAction==="ON" ? "bg-emerald-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}>
                  ON
                </button>
                <button onClick={() => setNewAction("OFF")}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition ${newAction==="OFF" ? "bg-red-600 text-white" : "text-slate-500 hover:bg-slate-50"}`}>
                  OFF
                </button>
              </div>
              <div className="flex items-center gap-1.5 flex-1 bg-white border border-slate-200 rounded-lg px-3">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="flex-1 text-xs bg-transparent outline-none py-1.5 text-slate-900 font-semibold"
                />
              </div>
            </div>

            {/* Label */}
            <input
              type="text"
              placeholder="Label (optional)"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-sky-400 text-slate-900"
            />

            {/* Repeat days */}
            <div>
              <p className="text-[10px] text-slate-500 font-semibold mb-1.5">REPEAT ON</p>
              <div className="flex gap-1">
                {DAY_LABELS.map((d, i) => (
                  <button key={i} onClick={() => toggleDay(i)}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition
                      ${newDays.includes(i)
                        ? "bg-sky-600 text-white"
                        : "bg-white border border-slate-200 text-slate-500 hover:bg-slate-50"}`}>
                    {d}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                {newDays.length === 0 ? "One time only" : newDays.sort().map((d) => DAY_FULL[d]).join(", ")}
              </p>
            </div>

            {/* Save button */}
            <button
              onClick={addSchedule}
              disabled={saving}
              className="w-full py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold transition disabled:opacity-50">
              {saving ? "Saving..." : `Save — ${newAction} at ${newTime}`}
            </button>
          </div>
        )}

        {/* Schedule list */}
        {schedules.length === 0 ? (
          <div className="text-center py-4 text-slate-400">
            <Clock className="w-6 h-6 mx-auto mb-1.5 opacity-40" />
            <p className="text-xs">No schedules set</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {schedules.map((s) => {
              const days = parseDays(s.repeatDays);
              return (
                <div key={s.id} className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  {/* Action badge */}
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0
                    ${s.action==="ON" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
                    {s.action}
                  </span>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="text-xs font-bold text-slate-900">{s.scheduledTime}</span>
                      <span className="text-[10px] text-slate-500 truncate">{s.label}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {days.length === 0 ? "One time" : days.length === 7 ? "Every day" : days.map((d) => DAY_FULL[d]).join(", ")}
                    </p>
                  </div>

                  {/* Delete */}
                  <button
                    onClick={() => deleteSchedule(s.id)}
                    disabled={schedLoading}
                    className="p-1 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition shrink-0">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}