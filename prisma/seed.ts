import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding Apex Building Accessories Shop...");

  // Default Owner Account
  const ownerHash = await bcrypt.hash("Admin123!", 12);
  await prisma.user.upsert({
    where: { username: "owner" },
    update: {},
    create: {
      username: "owner",
      passwordHash: ownerHash,
      fullName: "Shop Owner",
      email: "owner@apexhardware.com",
      role: "OWNER",
    },
  });

  // Default Staff Account
  const staffHash = await bcrypt.hash("Staff123!", 12);
  await prisma.user.upsert({
    where: { username: "staff" },
    update: {},
    create: {
      username: "staff",
      passwordHash: staffHash,
      fullName: "Shop Staff",
      email: "staff@apexhardware.com",
      role: "STAFF",
    },
  });

  // Categories
  const fasteners = await prisma.category.upsert({
    where: { name: "Fasteners & Screws" },
    update: {},
    create: { name: "Fasteners & Screws", description: "Bolts, nuts, screws, and anchors" },
  });

  const sealants = await prisma.category.upsert({
    where: { name: "Sealants & Adhesives" },
    update: {},
    create: { name: "Sealants & Adhesives", description: "Silicone sealants, foam, and structural glues" },
  });

  const hardware = await prisma.category.upsert({
    where: { name: "Door & Window Hardware" },
    update: {},
    create: { name: "Door & Window Hardware", description: "Hinges, locks, handles, and stays" },
  });

  const electrical = await prisma.category.upsert({
    where: { name: "Electrical Fittings" },
    update: {},
    create: { name: "Electrical Fittings", description: "Conduits, junction boxes, cable clips" },
  });

  // Suppliers
  const supplier1 = await prisma.supplier.create({
    data: {
      name: "Apex Hardware Wholesale",
      contactPerson: "Kwame Asante",
      phone: "0244000111",
      email: "kwame@apexwholesale.com",
      address: "Suame Magazine, Kumasi",
    },
  }).catch(() => prisma.supplier.findFirst({ where: { name: "Apex Hardware Wholesale" } })) as unknown;

  const supplier2 = await prisma.supplier.create({
    data: {
      name: "BuildRight Supplies Ghana",
      contactPerson: "Ama Osei",
      phone: "0302000222",
      email: "ama@buildright.gh",
      address: "Tema Industrial Area, Accra",
    },
  }).catch(() => prisma.supplier.findFirst({ where: { name: "BuildRight Supplies Ghana" } })) as unknown;

  // Items
  await prisma.item.upsert({
    where: { id: "item-bolt-m6" },
    update: {},
    create: {
      id: "item-bolt-m6",
      name: "M6 x 40mm Hex Stainless Bolt",
      categoryId: fasteners.id,
      unit: "pcs",
      costPrice: 2.50,
      sellingPrice: 4.00,
      quantity: 500,
      minThreshold: 100,
      location: "Shelf A1",
    },
  });

  await prisma.item.upsert({
    where: { id: "item-silicone-clr" },
    update: {},
    create: {
      id: "item-silicone-clr",
      name: "Clear Weatherproof Silicone 300ml",
      categoryId: sealants.id,
      unit: "tube",
      costPrice: 18.00,
      sellingPrice: 28.00,
      quantity: 8,
      minThreshold: 15,
      location: "Shelf B2",
    },
  });

  await prisma.item.upsert({
    where: { id: "item-hinge-100" },
    update: {},
    create: {
      id: "item-hinge-100",
      name: "100mm Heavy Duty Aluminum Hinge",
      categoryId: hardware.id,
      unit: "pair",
      costPrice: 35.00,
      sellingPrice: 55.00,
      quantity: 45,
      minThreshold: 10,
      location: "Shelf C3",
    },
  });

  await prisma.item.upsert({
    where: { id: "item-conduit-20" },
    update: {},
    create: {
      id: "item-conduit-20",
      name: "20mm PVC Conduit Pipe 3m",
      categoryId: electrical.id,
      unit: "length",
      costPrice: 12.00,
      sellingPrice: 18.00,
      quantity: 60,
      minThreshold: 20,
      location: "Shelf D1",
    },
  });

  console.log("✓ Default owner & staff accounts created");
  console.log("✓ Categories seeded");
  console.log("✓ Suppliers seeded");
  console.log("✓ Items seeded");
  console.log("Seeding complete!");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
