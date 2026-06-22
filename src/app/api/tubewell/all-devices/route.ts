// src/app/api/tubewell/all-devices/route.ts
// Returns all tubewell devices with their latest status for GIS map

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const devices = await prisma.tubewellDevice.findMany({
      where: { isActive: true },
    });

    const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);

    const devicesWithStatus = await Promise.all(
      devices.map(async (dev: Awaited<ReturnType<typeof prisma.tubewellDevice.findMany>>[number]) => {
        const latest = await prisma.tubewellData.findFirst({
          where: { deviceId: dev.deviceId },
          orderBy: { timestamp: "desc" },
          select: {
            flowRate: true, voltage: true,
            pumpStatus: true, timestamp: true,
          },
        });

        return {
          deviceId:   dev.deviceId,
          name:       dev.name,
          district:   dev.district,
          location:   dev.location,
          latitude:   dev.latitude,
          longitude:  dev.longitude,
          isOnline:   !!(latest && latest.timestamp >= fiveMinAgo),
          pumpStatus: latest?.pumpStatus ?? false,
          flowRate:   latest?.flowRate ?? 0,
          voltage:    latest?.voltage ?? 0,
          lastSeen:   latest?.timestamp ?? null,
        };
      })
    );

    return NextResponse.json({ devices: devicesWithStatus });
  } catch (err: unknown) {
    console.error("[all-devices]", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}