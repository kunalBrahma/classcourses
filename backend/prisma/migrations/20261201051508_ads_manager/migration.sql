-- CreateEnum
CREATE TYPE "AdDevice" AS ENUM ('DESKTOP', 'MOBILE');

-- CreateEnum
CREATE TYPE "AdKind" AS ENUM ('CODE', 'IMAGE', 'TEXT');

-- AlterTable
ALTER TABLE "BlogPost" ADD COLUMN     "showOnHome" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "AdPlacement" (
    "id" TEXT NOT NULL,
    "slotKey" TEXT NOT NULL,
    "device" "AdDevice" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "kind" "AdKind" NOT NULL DEFAULT 'IMAGE',
    "code" TEXT,
    "imageUrl" TEXT,
    "imageWidth" INTEGER,
    "imageHeight" INTEGER,
    "linkUrl" TEXT,
    "sponsorName" TEXT,
    "heading" TEXT,
    "description" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdPlacement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdPlacement_slotKey_device_key" ON "AdPlacement"("slotKey", "device");
