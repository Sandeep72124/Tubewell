import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const deviceId = searchParams.get("deviceId");

    if (!deviceId) {
      return NextResponse.json({ error: "deviceId required" }, { status: 400 });
    }

    const device = await prisma.tubewellDevice.findUnique({
      where: { deviceId },
    });

    if (!device) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }

    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const latest = await prisma.tubewellData.findFirst({
      where: { deviceId },
      orderBy: { timestamp: "desc" },
    });

    const isOnline = !!(latest && latest.timestamp >= fiveMinAgo);

    const activeFaults = await prisma.tubewellFault.findMany({
      where: { deviceId, resolved: false },
      orderBy: { timestamp: "desc" },
      take: 20,
    });

    const todayPumpOn = await prisma.tubewellData.count({
      where: {
        deviceId,
        pumpStatus: true,
        timestamp: { gte: todayStart },
      },
    });

    const runHours = Math.floor(todayPumpOn / 60);
    const runMins  = todayPumpOn % 60;

    const todayFlowAgg = await prisma.tubewellData.aggregate({
      where: {
        deviceId,
        timestamp: { gte: todayStart },
        flowRate:  { not: null },
      },
      _avg: { flowRate: true },
    });

    return NextResponse.json({
      device: {
        deviceId:  device.deviceId,
        name:      device.name,
        district:  device.district,
        location:  device.location,
        latitude:  device.latitude,
        longitude: device.longitude,
      },
      isOnline,
      latest: latest
        ? {
            flowRate:   latest.flowRate,
            pressure:   latest.pressure,
            voltage:    latest.voltage,
            current:    latest.current,
            discharge:  latest.discharge,
            pumpStatus: latest.pumpStatus,
            rssi:       latest.rssi,
            timestamp:  latest.timestamp,
          }
        : null,
      activeFaults: activeFaults.map((f: typeof activeFaults[number]) => ({
  id:          f.id,
  faultType:   f.faultType,
  description: f.description,
  severity:    f.severity,
  timestamp:   f.timestamp,
})),
      todayStats: {
        totalRunTime: `${runHours}h ${runMins}m`,
        avgFlowRate:  Math.round(todayFlowAgg._avg.flowRate ?? 0),
      },
    });
  } catch (err: unknown) {
    console.error("[live-status]", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}