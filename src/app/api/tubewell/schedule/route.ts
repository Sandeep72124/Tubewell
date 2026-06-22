// src/app/api/tubewell/schedule/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET — fetch schedules for a device
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const deviceId = searchParams.get("deviceId");
    if (!deviceId) return NextResponse.json({ error: "deviceId required" }, { status: 400 });

    const schedules = await prisma.tubewellSchedule.findMany({
      where: { deviceId, isActive: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ schedules });
  } catch (err) {
    console.error("[schedule GET]", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// POST — create a new schedule
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { deviceId, action, scheduledTime, repeatDays, label } = body;

    if (!deviceId || !action || !scheduledTime) {
      return NextResponse.json({ error: "deviceId, action, scheduledTime required" }, { status: 400 });
    }

    const schedule = await prisma.tubewellSchedule.create({
      data: {
        deviceId,
        action,        // "ON" | "OFF"
        scheduledTime, // "HH:MM" format
        repeatDays,    // e.g. [0,1,2,3,4,5,6] — 0=Sunday
        label: label ?? `${action} at ${scheduledTime}`,
        isActive: true,
      },
    });
    return NextResponse.json({ schedule });
  } catch (err) {
    console.error("[schedule POST]", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// DELETE — remove a schedule
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    await prisma.tubewellSchedule.update({
      where: { id },
      data: { isActive: false },
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[schedule DELETE]", err);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}