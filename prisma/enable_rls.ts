import "dotenv/config";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

async function enableRLS() {
  const tables = [
    "Category",
    "Supplier",
    "Accessory",
    "StockIn",
    "StockInItem",
    "StockOut",
  ];

  for (const table of tables) {
    try {
      await pool.query(`ALTER TABLE public."${table}" ENABLE ROW LEVEL SECURITY;`);
      console.log(`✓ Enabled RLS on "${table}"`);
    } catch (err: any) {
      console.log(`Failed on ${table}: ${err.message}`);
    }
  }
}

enableRLS().finally(() => pool.end());
