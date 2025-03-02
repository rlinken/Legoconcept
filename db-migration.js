import pg from 'pg';
const { Pool } = pg;

async function main() {
  console.log("Connecting to database...");
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
  
  try {
    console.log("Running migration...");
    
    // Update market_transactions table
    await pool.query(`
      ALTER TABLE market_transactions 
      ADD COLUMN IF NOT EXISTS platform_fee double precision,
      ADD COLUMN IF NOT EXISTS payment_intent_id text;
    `);
    
    console.log("Migration completed successfully!");
  } catch (error) {
    console.error("Migration error:", error);
  } finally {
    await pool.end();
  }
}

main();