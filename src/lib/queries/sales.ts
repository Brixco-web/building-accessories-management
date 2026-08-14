import { prisma } from '@/lib/prisma';

export type MonthRange = {
  start: Date;
  end: Date;
};

export function getMonthRange(year: number, month: number): MonthRange {
  return {
    start: new Date(year, month - 1, 1),
    end: new Date(year, month, 1),
  };
}

export function getPreviousMonthRange(now = new Date()): MonthRange {
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
  return { start, end };
}

export function getCurrentMonthStart(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export async function sumStockInCost(range: MonthRange): Promise<number> {
  const result = await prisma.stockIn.aggregate({
    where: { receivedDate: { gte: range.start, lt: range.end } },
    _sum: { totalCost: true },
  });
  return result._sum.totalCost ?? 0;
}

export async function sumStockInCostInclusiveEnd(range: MonthRange): Promise<number> {
  const result = await prisma.stockIn.aggregate({
    where: { receivedDate: { gte: range.start, lte: range.end } },
    _sum: { totalCost: true },
  });
  return result._sum.totalCost ?? 0;
}

export async function sumStockOutAmount(range: MonthRange): Promise<number> {
  const result = await prisma.stockOut.aggregate({
    where: { dispatchedAt: { gte: range.start, lt: range.end } },
    _sum: { totalAmount: true },
  });
  return result._sum.totalAmount ?? 0;
}

export async function sumStockOutProfit(range: MonthRange): Promise<number> {
  const result = await prisma.stockOut.aggregate({
    where: { dispatchedAt: { gte: range.start, lt: range.end } },
    _sum: { profit: true },
  });
  return result._sum.profit ?? 0;
}

export async function sumStockOutAmountInclusiveEnd(range: MonthRange): Promise<number> {
  const result = await prisma.stockOut.aggregate({
    where: { dispatchedAt: { gte: range.start, lte: range.end } },
    _sum: { totalAmount: true },
  });
  return result._sum.totalAmount ?? 0;
}
