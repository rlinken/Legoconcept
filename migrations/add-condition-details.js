import pg from 'pg';
const { Pool } = pg;

async function main() {
  console.log("Connecting to database...");
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
  
  try {
    console.log("Running migration to add condition_details...");
    
    // Add condition_details column to user_collections table
    await pool.query(`
      ALTER TABLE user_collections 
      ADD COLUMN IF NOT EXISTS condition_details JSONB DEFAULT '{}';
    `);
    
    console.log("Migration completed successfully!");
  } catch (error) {
    console.error("Migration error:", error);
  } finally {
    await pool.end();
  }
}

main();