import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { NextResponse } from 'next/server';
import { DiscountType } from '@prisma/client';
import { parseCursor, parseLimit } from '@/lib/queries/pagination';

type SaleLineInput = {
  itemId: string;
  quantity: number;
  sellingPrice?: number;
  costPrice?: number;
};

type DiscountInput = {
  type?: 'NONE' | 'MONEY' | 'FREE_ITEM';
  moneyAmount?: number;
  freeItemId?: string;
  freeQuantity?: number;
};

type SharedSaleData = {
  customerReference?: string;
  customerId?: string;
  notes?: string;
  dispatchedAt?: string;
  saleReference?: string;
};

async function processSaleLine(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  line: SaleLineInput,
  shared: SharedSaleData,
  userId: string,
  options?: {
    discountType?: DiscountType;
    discountAmount?: number;
    forceSellingPrice?: number;
  }
) {
  const item = await tx.item.findUnique({ where: { id: line.itemId } });
  if (!item) throw new Error(`Item not found: ${line.itemId}`);
  if (item.quantity < Number(line.quantity)) {
    throw new Error(`Not enough stock for ${item.name} (available: ${item.quantity})`);
  }

  const finalSellingPrice =
    options?.forceSellingPrice !== undefined
      ? options.forceSellingPrice
      : line.sellingPrice !== undefined
        ? Number(line.sellingPrice)
        : item.sellingPrice;
  const finalCostPrice = line.costPrice !== undefined ? Number(line.costPrice) : item.costPrice;
  let totalAmount = finalSellingPrice * Number(line.quantity);
  let profit = (finalSellingPrice - finalCostPrice) * Number(line.quantity);

  const discountType = options?.discountType ?? DiscountType.NONE;
  const discountAmount = options?.discountAmount ?? 0;

  if (discountType === DiscountType.MONEY && discountAmount > 0) {
    totalAmount = Math.max(0, totalAmount - discountAmount);
    profit = Math.max(-finalCostPrice * Number(line.quantity), profit - discountAmount);
  }

  const stockOut = await tx.stockOut.create({
    data: {
      itemId: line.itemId,
      quantity: Number(line.quantity),
      sellingPrice: finalSellingPrice,
      costPrice: finalCostPrice,
      totalAmount,
      profit,
      discountType,
      discountAmount: discountType === DiscountType.MONEY ? discountAmount : 0,
      saleReference: shared.saleReference,
      customerId: shared.customerId,
      customerReference: shared.customerReference,
      notes: shared.notes,
      dispatchedAt: shared.dispatchedAt ? new Date(shared.dispatchedAt) : new Date(),
      createdByUserId: userId,
    },
  });

  await tx.item.update({
    where: { id: line.itemId },
    data: { quantity: { decrement: Number(line.quantity) } },
  });

  const discountNote =
    discountType === DiscountType.MONEY
      ? `, Discount: GH₵${discountAmount.toFixed(2)} off`
      : discountType === DiscountType.FREE_ITEM
        ? ', Free item'
        : '';

  await tx.activityLog.create({
    data: {
      action: 'STOCK_OUT',
      details: `Dispatched ${line.quantity} of ${item.name} (Selling: GH₵${finalSellingPrice}, Total: GH₵${totalAmount.toFixed(2)}, Profit: GH₵${profit.toFixed(2)}${discountNote})`,
      quantityChange: -Number(line.quantity),
      userId,
    },
  });

  return stockOut;
}

type PaymentInputBody = {
  type?: 'FULL' | 'PARTIAL' | 'CREDIT';
  amountPaid?: number;
  customerId?: string;
};

async function recordSaleCredit(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  saleReference: string,
  saleTotal: number,
  payment: PaymentInputBody,
  userId: string
) {
  const type = payment.type ?? 'FULL';
  const customerId = payment.customerId;
  if ((type === 'PARTIAL' || type === 'CREDIT') && !customerId) {
    throw new Error('Select or add a customer for credit or half payment');
  }
  if (!customerId) return;

  const customer = await tx.customer.findUnique({ where: { id: customerId } });
  if (!customer) throw new Error('Customer not found');

  let amountPaid = Number(payment.amountPaid ?? saleTotal);
  if (type === 'FULL') amountPaid = saleTotal;
  if (type === 'CREDIT') amountPaid = 0;
  if (type === 'PARTIAL') {
    amountPaid = Math.min(Math.max(0, amountPaid || saleTotal / 2), saleTotal);
  }
  const amountOwed = Math.max(0, saleTotal - amountPaid);
  if (amountOwed <= 0) return;

  await tx.customerCredit.create({
    data: {
      customerId,
      saleReference,
      saleTotal,
      amountPaid,
      amountOwed,
      paymentType: type,
    },
  });

  await tx.customer.update({
    where: { id: customerId },
    data: { balanceOwed: { increment: amountOwed } },
  });

  await tx.activityLog.create({
    data: {
      action: 'CUSTOMER_PAYMENT',
      details: `${type === 'PARTIAL' ? 'Half payment' : type === 'CREDIT' ? 'On credit' : 'Full payment'} on ${saleReference} — ${customer.name} paid GH₵${amountPaid.toFixed(2)}, owes GH₵${amountOwed.toFixed(2)}`,
      userId,
    },
  });
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const limit = parseLimit(searchParams, 50);
    const cursor = parseCursor(searchParams);

    const records = await prisma.stockOut.findMany({
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ dispatchedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        quantity: true,
        sellingPrice: true,
        costPrice: true,
        totalAmount: true,
        profit: true,
        discountType: true,
        discountAmount: true,
        customerReference: true,
        notes: true,
        saleReference: true,
        dispatchedAt: true,
        item: { select: { name: true, unit: true } },
        createdBy: { select: { fullName: true } },
      },
    });

    const hasMore = records.length > limit;
    const data = hasMore ? records.slice(0, limit) : records;
    const nextCursor = hasMore ? data[data.length - 1]?.id ?? null : null;

    return NextResponse.json({ data, nextCursor, hasMore });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const {
      items,
      itemId,
      quantity,
      sellingPrice,
      costPrice,
      customerReference,
      notes,
      dispatchedAt,
      discount,
      payment,
      customerId,
    } = body;
    const userId = (session.user as { id: string }).id;
    const saleReference = `SALE-${Date.now()}`;
    const discountInput = (discount ?? { type: 'NONE' }) as DiscountInput;
    const paymentInput = (payment ?? { type: 'FULL', customerId }) as PaymentInputBody;

    let resolvedCustomerRef = customerReference as string | undefined;
    if (paymentInput.customerId) {
      const customer = await prisma.customer.findUnique({ where: { id: paymentInput.customerId } });
      if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 400 });
      resolvedCustomerRef = customer.name;
    }

    const shared: SharedSaleData = {
      customerReference: resolvedCustomerRef,
      customerId: paymentInput.customerId,
      notes,
      dispatchedAt,
      saleReference,
    };

    const discountType =
      discountInput.type === 'MONEY'
        ? DiscountType.MONEY
        : discountInput.type === 'FREE_ITEM'
          ? DiscountType.FREE_ITEM
          : DiscountType.NONE;

    const moneyDiscount =
      discountType === DiscountType.MONEY ? Math.max(0, Number(discountInput.moneyAmount) || 0) : 0;

    if (items?.length) {
      const lines = items as SaleLineInput[];
      for (const line of lines) {
        if (!line.itemId || Number(line.quantity) <= 0) {
          return NextResponse.json({ error: 'Each line must have an item and quantity greater than 0' }, { status: 400 });
        }
      }

      const subtotal = lines.reduce((sum, line) => {
        const price = line.sellingPrice !== undefined ? Number(line.sellingPrice) : 0;
        return sum + price * Number(line.quantity);
      }, 0);

      if (discountType === DiscountType.MONEY && moneyDiscount > subtotal) {
        return NextResponse.json({ error: 'Money discount cannot exceed the sale subtotal' }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const created = [];
        for (let i = 0; i < lines.length; i++) {
          const isLastPaidLine = i === lines.length - 1;
          created.push(
            await processSaleLine(
              tx,
              lines[i],
              shared,
              userId,
              isLastPaidLine && discountType === DiscountType.MONEY
                ? { discountType: DiscountType.MONEY, discountAmount: moneyDiscount }
                : undefined
            )
          );
        }

        if (discountType === DiscountType.FREE_ITEM) {
          const freeItemId = discountInput.freeItemId;
          const freeQuantity = Number(discountInput.freeQuantity);
          if (!freeItemId || freeQuantity <= 0) {
            throw new Error('Free item and quantity are required for free item discount');
          }
          const freeItem = await tx.item.findUnique({ where: { id: freeItemId } });
          if (!freeItem) throw new Error('Free item not found');
          created.push(
            await processSaleLine(
              tx,
              { itemId: freeItemId, quantity: freeQuantity, costPrice: freeItem.costPrice },
              shared,
              userId,
              { discountType: DiscountType.FREE_ITEM, forceSellingPrice: 0 }
            )
          );
        }

        const saleTotal = created.reduce((sum, row) => sum + row.totalAmount, 0);
        await recordSaleCredit(tx, saleReference, saleTotal, paymentInput, userId);
        return created;
      });

      return NextResponse.json(result, { status: 201 });
    }

    if (!itemId || Number(quantity) <= 0) {
      return NextResponse.json({ error: 'Item and quantity required' }, { status: 400 });
    }

    const linePrice = sellingPrice !== undefined ? Number(sellingPrice) : 0;
    const subtotal = linePrice * Number(quantity);
    if (discountType === DiscountType.MONEY && moneyDiscount > subtotal) {
      return NextResponse.json({ error: 'Money discount cannot exceed the sale subtotal' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const created = [
        await processSaleLine(
          tx,
          { itemId, quantity: Number(quantity), sellingPrice, costPrice },
          shared,
          userId,
          discountType === DiscountType.MONEY
            ? { discountType: DiscountType.MONEY, discountAmount: moneyDiscount }
            : undefined
        ),
      ];

      if (discountType === DiscountType.FREE_ITEM) {
        const freeItemId = discountInput.freeItemId;
        const freeQuantity = Number(discountInput.freeQuantity);
        if (!freeItemId || freeQuantity <= 0) {
          throw new Error('Free item and quantity are required for free item discount');
        }
        const freeItem = await tx.item.findUnique({ where: { id: freeItemId } });
        if (!freeItem) throw new Error('Free item not found');
        created.push(
          await processSaleLine(
            tx,
            { itemId: freeItemId, quantity: freeQuantity, costPrice: freeItem.costPrice },
            shared,
            userId,
            { discountType: DiscountType.FREE_ITEM, forceSellingPrice: 0 }
          )
        );
      }

      const saleTotal = created.reduce((sum, row) => sum + row.totalAmount, 0);
      await recordSaleCredit(tx, saleReference, saleTotal, paymentInput, userId);
      return created;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    const status =
      message.includes('Not enough stock') ||
      message.includes('Each line must') ||
      message.includes('discount') ||
      message.includes('Free item') ||
      message.includes('customer') ||
      message.includes('Customer')
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
