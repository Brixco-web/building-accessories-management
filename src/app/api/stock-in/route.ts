import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const stockIns = await prisma.stockIn.findMany({
      include: {
        supplier: true,
        items: {
          include: {
            accessory: true,
          },
        },
      },
      orderBy: { receivedDate: "desc" },
    });
    return NextResponse.json(stockIns);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { referenceNumber, supplierId, notes, items } = body;

    if (!referenceNumber || !supplierId || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Reference number, supplier, and at least one item are required." },
        { status: 400 }
      );
    }

    // Process StockIn and update accessory inventory inside an ACID transaction
    const result = await prisma.$transaction(async (tx) => {
      let totalCost = 0;

      const stockIn = await tx.stockIn.create({
        data: {
          referenceNumber,
          supplierId,
          notes,
          totalCost: 0,
        },
      });

      for (const item of items) {
        const qty = parseInt(item.quantity);
        const cost = parseFloat(item.unitCost);
        const itemTotal = qty * cost;
        totalCost += itemTotal;

        // Create line item
        await tx.stockInItem.create({
          data: {
            stockInId: stockIn.id,
            accessoryId: item.accessoryId,
            quantity: qty,
            unitCost: cost,
            totalCost: itemTotal,
          },
        });

        // Increment stock count in inventory
        await tx.accessory.update({
          where: { id: item.accessoryId },
          data: {
            quantity: { increment: qty },
            unitCost: cost, // update to latest unit cost
          },
        });
      }

      // Update total transaction cost
      const updatedStockIn = await tx.stockIn.update({
        where: { id: stockIn.id },
        data: { totalCost },
        include: {
          supplier: true,
          items: { include: { accessory: true } },
        },
      });

      return updatedStockIn;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
