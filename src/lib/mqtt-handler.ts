import mqtt from "mqtt";
import { prisma } from "./prisma";

const BROKER = process.env.MQTT_BROKER_URL ?? "mqtt://13.232.107.213:1883";
const USERNAME = process.env.MQTT_USERNAME ?? "frinso";
const PASSWORD = process.env.MQTT_PASSWORD ?? "frinso2024";

export interface TubewellPayload {
  flowRate?: number;
  pressure?: number;
  voltage?: number;
  current?: number;
  discharge?: number;
  pumpStatus?: boolean;
  rssi?: number;
}

let client: mqtt.MqttClient | null = null;

export function startMqttSubscriber() {
  if (client) return;

  client = mqtt.connect(BROKER, {
    username: USERNAME,
    password: PASSWORD,
    reconnectPeriod: 5000,
    connectTimeout: 10000,
  });

  client.on("connect", () => {
    console.log("[Tubewell MQTT] Connected");
    client?.subscribe("tubewell/+/data", { qos: 1 }, (err) => {
      if (err) console.error("[Tubewell MQTT] Subscribe error:", err);
      else console.log("[Tubewell MQTT] Subscribed to tubewell/+/data");
    });
  });

  client.on("message", async (topic, message) => {
    try {
      // topic: tubewell/{deviceId}/data
      const parts = topic.split("/");
      if (parts.length !== 3 || parts[2] !== "data") return;
      const deviceId = parts[1];

      const payload: TubewellPayload = JSON.parse(message.toString());
      await processTubewellData(deviceId, payload);
    } catch (e) {
      console.error("[Tubewell MQTT] Message error:", e);
    }
  });

  client.on("error", (err) => {
    console.error("[Tubewell MQTT] Error:", err);
  });

  client.on("disconnect", () => {
    console.log("[Tubewell MQTT] Disconnected");
  });
}

async function processTubewellData(deviceId: string, payload: TubewellPayload) {
  const device = await prisma.tubewellDevice.findUnique({
    where: { deviceId },
    select: { id: true },
  });

  if (!device) {
    console.warn(`[Tubewell MQTT] Unknown device: ${deviceId}`);
    return;
  }

  // Save data
  await prisma.tubewellData.create({
    data: {
      deviceId,
      flowRate:   payload.flowRate   ?? null,
      pressure:   payload.pressure   ?? null,
      voltage:    payload.voltage    ?? null,
      current:    payload.current    ?? null,
      discharge:  payload.discharge  ?? null,
      pumpStatus: payload.pumpStatus ?? false,
      rssi:       payload.rssi       ?? null,
    },
  });

  // Auto fault detection
  await detectFaults(deviceId, payload);
}

async function detectFaults(deviceId: string, p: TubewellPayload) {
  const checks = [
    {
      type:      "LOW_VOLTAGE",
      desc:      `Low Voltage: ${p.voltage}V`,
      severity:  "WARNING",
      condition: p.voltage !== undefined && p.voltage < 180,
    },
    {
      type:      "OVERLOAD",
      desc:      `Overload: ${p.current}A`,
      severity:  "CRITICAL",
      condition: p.current !== undefined && p.current > 20,
    },
    {
      type:      "DEVICE_MALFUNCTION",
      desc:      `Pump ON but no flow: ${p.flowRate} LPM`,
      severity:  "CRITICAL",
      condition: !!p.pumpStatus && p.flowRate !== undefined && p.flowRate < 10,
    },
  ];

  const debounce = new Date(Date.now() - 10 * 60 * 1000);

  for (const c of checks) {
    if (!c.condition) continue;
    const exists = await prisma.tubewellFault.findFirst({
      where: {
        deviceId,
        faultType: c.type,
        resolved:  false,
        timestamp: { gte: debounce },
      },
    });
    if (!exists) {
      await prisma.tubewellFault.create({
        data: {
          deviceId,
          faultType:   c.type,
          description: c.desc,
          severity:    c.severity,
        },
      });
    }
  }
}