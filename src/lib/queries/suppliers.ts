type OrderLine = {
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
};

type PendingOrder = {
  status: string;
  items: OrderLine[];
};

export function computeOrderDebt(orders: PendingOrder[]): number {
  return orders
    .filter(o => o.status === 'PENDING' || o.status === 'PARTIALLY_RECEIVED')
    .reduce((sum, order) => {
      const remaining = order.items.reduce(
        (s, line) => s + (line.quantityOrdered - line.quantityReceived) * line.unitCost,
        0
      );
      return sum + remaining;
    }, 0);
}

export function computeAmountOwed(
  balanceOwed: number,
  orders: PendingOrder[]
): number {
  return Math.max(0, (balanceOwed ?? 0) + computeOrderDebt(orders));
}

export type SupplierDebtRow = {
  id: string;
  name: string;
  balanceOwed: number;
  orderDebt: number;
  amountOwed: number;
};

export function toSupplierDebtRow(
  supplier: { id: string; name: string; balanceOwed: number },
  orders: PendingOrder[]
): SupplierDebtRow {
  const orderDebt = computeOrderDebt(orders);
  return {
    id: supplier.id,
    name: supplier.name,
    balanceOwed: supplier.balanceOwed ?? 0,
    orderDebt,
    amountOwed: Math.max(0, (supplier.balanceOwed ?? 0) + orderDebt),
  };
}
