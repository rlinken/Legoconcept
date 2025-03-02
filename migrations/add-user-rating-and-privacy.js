import 'dotenv/config';
import pg from 'pg';
const { Pool } = pg;

async function main() {
  console.log('Starting migration for user rating and privacy settings...');
  
  // Connect to the database
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    // Begin a transaction
    await pool.query('BEGIN');

    // Add rating column
    console.log('Adding rating column to users table...');
    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS rating REAL DEFAULT 0
    `);

    // Add transaction_count column
    console.log('Adding transaction_count column to users table...');
    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS transaction_count INTEGER DEFAULT 0
    `);

    // Add privacy settings columns
    console.log('Adding privacy settings columns to users table...');
    await pool.query(`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS is_public_profile BOOLEAN DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS show_collection BOOLEAN DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS show_watchlist BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS show_bio BOOLEAN DEFAULT TRUE
    `);

    // Commit the transaction
    await pool.query('COMMIT');
    console.log('Migration completed successfully.');
  } catch (error) {
    // Rollback the transaction in case of error
    await pool.query('ROLLBACK');
    console.error('Migration failed:', error);
    throw error;
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Migration failed with error:', err);
  process.exit(1);
});