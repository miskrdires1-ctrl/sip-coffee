-- AlterTable
ALTER TABLE "DeliveryZone" ADD COLUMN     "etaMinutes" INTEGER NOT NULL DEFAULT 45;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deliveryLat" DOUBLE PRECISION,
ADD COLUMN     "deliveryLng" DOUBLE PRECISION,
ADD COLUMN     "promisedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "RestaurantSettings" ADD COLUMN     "prepMinutes" INTEGER NOT NULL DEFAULT 25;
