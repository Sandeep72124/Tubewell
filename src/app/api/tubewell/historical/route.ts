import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const deviceId  = searchParams.get("deviceId");
    const range     = searchParams.get("range") ?? "7d";
    const parameter = searchParams.get("parameter") ?? "flowRate";

    if (!deviceId) {
      return NextResponse.json({ error: "deviceId required" }, { status: 400 });
    }

    const device = await prisma.tubewellDevice.findUnique({
      where: { deviceId },
      select: { deviceId: true },
    });

    if (!device) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }

    const now = new Date();
    let fromDate: Date;
    switch (range) {
      case "1d":  fromDate = new Date(now.getTime() - 24 * 60 * 60 * 1000); break;
      case "30d": fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); break;
      default:    fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    const rows = await prisma.tubewellData.findMany({
      where: {
        deviceId,
        timestamp: { gte: fromDate },
      },
      orderBy: { timestamp: "asc" },
      select: {
        timestamp:  true,
        flowRate:   true,
        pressure:   true,
        voltage:    true,
        current:    true,
        discharge:  true,
        pumpStatus: true,
      },
      take: 500,
    });

    // Downsample if too many points
    let data = rows;
    if (rows.length > 200) {
      const step = Math.ceil(rows.length / 200);
      data = rows.filter((_: typeof rows[number], i: number) => i % step === 0);
    }

    const chartData = data.map((r: typeof rows[number]) => ({
      timestamp:  r.timestamp.toISOString(),
      label:      formatLabel(r.timestamp, range),
      flowRate:   r.flowRate   ?? 0,
      pressure:   r.pressure   ?? 0,
      voltage:    r.voltage    ?? 0,
      current:    r.current    ?? 0,
      discharge:  r.discharge  ?? 0,
      pumpStatus: r.pumpStatus ? 1 : 0,
    }));

    // Daily aggregates
    const dailyMap: Record<string, {
      flowSum: number;
      flowCount: number;
      voltageSum: number;
      currentMax: number;
    }> = {};

    for (const row of rows) {
      const key = row.timestamp.toISOString().split("T")[0];
      if (!dailyMap[key]) {
        dailyMap[key] = { flowSum: 0, flowCount: 0, voltageSum: 0, currentMax: 0 };
      }
      if (row.flowRate !== null) {
        dailyMap[key].flowSum   += row.flowRate;
        dailyMap[key].flowCount += 1;
      }
      if (row.voltage !== null) {
        dailyMap[key].voltageSum += row.voltage;
      }
      if (row.current !== null && row.current > dailyMap[key].currentMax) {
        dailyMap[key].currentMax = row.current;
      }
    }

    const dailyAgg = Object.entries(dailyMap).map(([date, v]) => ({
      date,
      avgFlow:    v.flowCount > 0 ? Math.round(v.flowSum / v.flowCount) : 0,
      avgVoltage: v.flowCount > 0 ? Math.round(v.voltageSum / v.flowCount) : 0,
      maxCurrent: Math.round(v.currentMax),
    }));

    return NextResponse.json({
      range,
      parameter,
      points:    chartData,
      dailyAgg,
      totalRows: rows.length,
    });
  } catch (err: unknown) {
    console.error("[historical]", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

function formatLabel(date: Date, range: string): string {
  if (range === "1d") {
    return date.toLocaleTimeString("en-IN", {
      hour:   "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString("en-IN", {
    day:   "2-digit",
    month: "short",
  });
}