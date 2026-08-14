import { prisma } from '@/lib/prisma';

export type LowStockItem = {
  id: string;
  name: string;
  quantity: number;
  minThreshold: number;
  unit: string;
};

export async function getInventoryValue(): Promise<number> {
  const result = await prisma.$queryRaw<{ total: number }[]>`
    SELECT COALESCE(SUM(quantity * "costPrice"), 0)::float AS total FROM "Item"
  `;
  return result[0]?.total ?? 0;
}

export async function getLowStockItems(take = 20): Promise<LowStockItem[]> {
  return prisma.$queryRaw<LowStockItem[]>`
    SELECT id, name, quantity, "minThreshold", unit
    FROM "Item"
    WHERE quantity <= "minThreshold"
    ORDER BY quantity ASC
    LIMIT ${take}
  `;
}
