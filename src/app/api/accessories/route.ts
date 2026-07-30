import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const accessories = await prisma.accessory.findMany({
      include: {
        category: true,
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(accessories);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sku, name, description, categoryId, unit, unitCost, quantity, minThreshold, location } = body;

    if (!sku || !name || !categoryId) {
      return NextResponse.json(
        { error: "SKU, Name, and Category are required" },
        { status: 400 }
      );
    }

    const accessory = await prisma.accessory.create({
      data: {
        sku,
        name,
        description,
        categoryId,
        unit: unit || "pcs",
        unitCost: parseFloat(unitCost) || 0,
        quantity: parseInt(quantity) || 0,
        minThreshold: parseInt(minThreshold) || 10,
        location,
      },
      include: { category: true },
    });

    return NextResponse.json(accessory, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
