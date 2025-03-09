/**
 * Script to create admin_logs table and add description column to market_listings
 */
import { db } from './server/db';
import { sql } from 'drizzle-orm';

async function updateAdminTables() {
  console.log('Starting admin tables update...');
  
  try {
    // Create admin_logs table
    console.log('Creating admin_logs table...');
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS admin_logs (
        id SERIAL PRIMARY KEY,
        admin_id INTEGER NOT NULL REFERENCES users(id),
        action TEXT NOT NULL,
        entity_type TEXT,
        entity_id INTEGER,
        details JSONB,
        ip_address TEXT,
        user_agent TEXT,
        timestamp TIMESTAMP DEFAULT NOW() NOT NULL
      )
    `);
    console.log('admin_logs table created successfully.');
    
    // Check if description column exists in market_listings
    const checkResult = await db.execute(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'market_listings' AND column_name = 'description'
    `);
    
    // If description column doesn't exist, add it
    if (checkResult.rows.length === 0) {
      console.log('Adding description column to market_listings table...');
      await db.execute(sql`
        ALTER TABLE market_listings
        ADD COLUMN IF NOT EXISTS description TEXT
      `);
      console.log('description column added successfully.');
    } else {
      console.log('description column already exists in market_listings table.');
    }
    
    console.log('Database update completed successfully.');
  } catch (error) {
    console.error('Error updating database:', error);
    process.exit(1);
  }
}

// Execute the update function
updateAdminTables()
  .then(() => {
    console.log('Admin tables update completed.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Failed to update admin tables:', error);
    process.exit(1);
  });