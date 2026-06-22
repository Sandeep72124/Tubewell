// src/lib/tubewell/scheduleExecutor.ts
// Call this from a cron job or Next.js route handler every minute
// Add to your server.ts: setInterval(executeTubewellSchedules, 60000);

import { prisma } from "@/lib/prisma";
import mqtt from "mqtt";

const BROKER   = process.env.MQTT_BROKER_URL ?? "mqtt://13.232.107.213:1883";
const USERNAME = process.env.MQTT_USERNAME   ?? "frinso";
const PASSWORD = process.env.MQTT_PASSWORD   ?? "frinso2024";

export async function executeTubewellSchedules() {
  try {
    const now     = new Date();
    const hhmm    = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    const dayOfWeek = now.getDay(); // 0=Sun, 6=Sat

    const schedules = await prisma.tubewellSchedule.findMany({
      where: { isActive: true, scheduledTime: hhmm },
    });

    for (const sch of schedules) {
      // Check repeat days
      const days: number[] = JSON.parse(sch.repeatDays || "[]");
      if (days.length > 0 && !days.includes(dayOfWeek)) continue;

      // Publish MQTT command
      await publishCommand(sch.deviceId, sch.action as "ON" | "OFF");

      // Update lastRun
      await prisma.tubewellSchedule.update({
        where: { id: sch.id },
        data: { lastRun: now },
      });

      console.log(`[Schedule] ${sch.deviceId} → ${sch.action} at ${hhmm}`);
    }
  } catch (err) {
    console.error("[Schedule executor]", err);
  }
}

async function publishCommand(deviceId: string, action: "ON" | "OFF") {
  return new Promise<void>((resolve, reject) => {
    const client = mqtt.connect(BROKER, {
      username: USERNAME, password: PASSWORD, connectTimeout: 5000,
    });
    client.on("connect", () => {
      client.publish(
        `tubewell/${deviceId}/command`,
        JSON.stringify({ action, ts: Date.now(), source: "schedule" }),
        { qos: 1 },
        (err?: Error) => { client.end(); err ? reject(err) : resolve(); }
      );
    });
    client.on("error", (err: Error) => { client.end(); reject(err); });
  });
}