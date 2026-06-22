-- CreateTable
CREATE TABLE "TubewellDevice" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deviceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "district" TEXT,
    "location" TEXT,
    "latitude" REAL,
    "longitude" REAL,
    "organizationId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TubewellData" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deviceId" TEXT NOT NULL,
    "flowRate" REAL,
    "pressure" REAL,
    "voltage" REAL,
    "current" REAL,
    "discharge" REAL,
    "pumpStatus" BOOLEAN NOT NULL DEFAULT false,
    "rssi" INTEGER,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TubewellData_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "TubewellDevice" ("deviceId") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TubewellFault" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deviceId" TEXT NOT NULL,
    "faultType" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'WARNING',
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" DATETIME,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TubewellFault_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "TubewellDevice" ("deviceId") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TubewellDevice_deviceId_key" ON "TubewellDevice"("deviceId");

-- CreateIndex
CREATE INDEX "TubewellData_deviceId_timestamp_idx" ON "TubewellData"("deviceId", "timestamp");

-- CreateIndex
CREATE INDEX "TubewellFault_deviceId_timestamp_idx" ON "TubewellFault"("deviceId", "timestamp");

-- CreateIndex
CREATE INDEX "TubewellFault_resolved_idx" ON "TubewellFault"("resolved");
