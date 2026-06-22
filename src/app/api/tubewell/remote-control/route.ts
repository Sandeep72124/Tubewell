import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import mqtt from "mqtt";

const BROKER   = process.env.MQTT_BROKER_URL ?? "mqtt://13.232.107.213:1883";
const USERNAME = process.env.MQTT_USERNAME   ?? "frinso";
const PASSWORD = process.env.MQTT_PASSWORD   ?? "frinso2024";

export async function POST(req: NextRequest) {
  try {
    const body   = await req.json();
    const { deviceId, action } = body as { deviceId: string; action: string };

    if (!deviceId || !["ON", "OFF"].includes(action)) {
      return NextResponse.json(
        { error: "deviceId and action (ON/OFF) required" },
        { status: 400 }
      );
    }

    const device = await prisma.tubewellDevice.findUnique({
      where: { deviceId },
      select: { id: true },
    });

    if (!device) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }

    // Publish MQTT command
    await new Promise<void>((resolve, reject) => {
      const client = mqtt.connect(BROKER, {
        username:       USERNAME,
        password:       PASSWORD,
        connectTimeout: 5000,
      });

      client.on("connect", () => {
        const topic   = `tubewell/${deviceId}/command`;
        const payload = JSON.stringify({
          action,
          ts: Date.now(),
        });

       client.publish(topic, payload, { qos: 1 }, (err?: Error) => {
  client.end();
  if (err) reject(err);
  else resolve();
});
      });

      client.on("error", (err: Error) => {
        client.end();
        reject(err);
      });
    });

    console.log(`[Remote Control] ${deviceId} → ${action}`);
    return NextResponse.json({ success: true, deviceId, action });
  } catch (err: unknown) {
    console.error("[remote-control]", err);
    return NextResponse.json(
      { error: "Failed to send command" },
      { status: 500 }
    );
  }
}