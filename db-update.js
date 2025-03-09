/**
 * Database update script to create admin_logs table and add description column to market_listings
 */
import { Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { sql } from 'drizzle-orm';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Create database connection
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);

async function main() {
  console.log('Starting database update...');
  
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
  
  process.exit(0);
}

main();