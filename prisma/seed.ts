import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding database...");

  // Seed Categories
  const fasteners = await prisma.category.upsert({
    where: { name: "Fasteners & Screws" },
    update: {},
    create: {
      name: "Fasteners & Screws",
      description: "Bolts, nuts, self-tapping screws, and anchors",
    },
  });

  const sealants = await prisma.category.upsert({
    where: { name: "Sealants & Adhesives" },
    update: {},
    create: {
      name: "Sealants & Adhesives",
      description: "Silicone sealants, foam expansion, and structural glues",
    },
  });

  const hardware = await prisma.category.upsert({
    where: { name: "Door & Window Hardware" },
    update: {},
    create: {
      name: "Door & Window Hardware",
      description: "Hinges, locks, handles, and friction stays",
    },
  });

  // Seed Suppliers
  const supplierA = await prisma.supplier.create({
    data: {
      name: "Apex Fastener Supplies Ltd",
      contactPerson: "David Smith",
      phone: "+1 555-0192",
      email: "orders@apexfasteners.com",
      address: "Industrial Zone 4, Block B",
    },
  });

  const supplierB = await prisma.supplier.create({
    data: {
      name: "BuildPro Accessories Co",
      contactPerson: "Sarah Jenkins",
      phone: "+1 555-0843",
      email: "sales@buildpro.com",
      address: "Warehouse Way 12",
    },
  });

  // Seed Accessories
  await prisma.accessory.upsert({
    where: { sku: "SCR-M6-40" },
    update: {},
    create: {
      sku: "SCR-M6-40",
      name: "M6 x 40mm Hex Stainless Bolt",
      description: "316 Grade Stainless steel hex bolt",
      categoryId: fasteners.id,
      unit: "pcs",
      unitCost: 0.45,
      quantity: 500,
      minThreshold: 100,
      location: "Aisle A - Rack 2",
    },
  });

  await prisma.accessory.upsert({
    where: { sku: "SIL-WEATHER-CLR" },
    update: {},
    create: {
      sku: "SIL-WEATHER-CLR",
      name: "Clear Weatherproof Silicone 300ml",
      description: "Neutral cure silicone sealant for glass and aluminum",
      categoryId: sealants.id,
      unit: "tube",
      unitCost: 4.20,
      quantity: 15, // Low stock on purpose for testing
      minThreshold: 30,
      location: "Shelf B - Temp Control",
    },
  });

  await prisma.accessory.upsert({
    where: { sku: "HNG-HEAVY-100" },
    update: {},
    create: {
      sku: "HNG-HEAVY-100",
      name: "100mm Heavy Duty Aluminum Hinge",
      description: "Anodized finish architectural hinge",
      categoryId: hardware.id,
      unit: "pair",
      unitCost: 8.50,
      quantity: 80,
      minThreshold: 20,
      location: "Shelf C1",
    },
  });

  console.log("Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
