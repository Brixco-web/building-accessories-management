export const queryKeys = {
  dashboard: ['dashboard'] as const,
  items: (mode: 'full' | 'picker' = 'full') => ['items', mode] as const,
  categories: ['categories'] as const,
  suppliers: (mode: 'summary' | 'full' = 'summary') => ['suppliers', mode] as const,
  supplier: (id: string) => ['supplier', id] as const,
  customers: ['customers'] as const,
  customer: (id: string) => ['customer', id] as const,
  orders: ['orders'] as const,
  stockOut: ['stock-out'] as const,
  financial: (month: number, year: number) => ['financial', month, year] as const,
  reports: (month: number, year: number) => ['reports', month, year] as const,
  activityLogs: (filters: Record<string, string>) => ['activity-logs', filters] as const,
  users: ['users'] as const,
};

export const staleTimes = {
  categories: 5 * 60 * 1000,
  suppliersSummary: 5 * 60 * 1000,
  itemsFull: 60 * 1000,
  itemsPicker: 30 * 1000,
  dashboard: 30 * 1000,
  default: 30 * 1000,
};
