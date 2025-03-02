import 'dotenv/config';
import { drizzle } from 'drizzle-orm/neon-serverless';
import pg from 'pg';
const { Pool } = pg;
import * as schema from './shared/schema.js';

async function main() {
  console.log("Initializing database connection...");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  // Add platformFee and paymentIntentId to market_transactions table
  console.log("Updating schema...");
  
  try {
    await pool.query(`
      ALTER TABLE market_transactions 
      ADD COLUMN IF NOT EXISTS platform_fee double precision,
      ADD COLUMN IF NOT EXISTS payment_intent_id text;
    `);
    console.log("Schema updated successfully!");
  } catch (error) {
    console.error("Error updating schema:", error);
  }

  console.log("Done!");
  pool.end();
}

main().catch(console.error);