/**
 * Migration script to add new fields to the lego_sets table
 */
import 'dotenv/config';
import pg from 'pg';

async function main() {
  const { Pool } = pg;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  
  try {
    console.log('Adding new fields to lego_sets table...');
    
    // Begin transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Check if columns already exist before adding them
      const result = await client.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'lego_sets' 
        AND column_name IN ('minifig_count', 'tags', 'last_updated')
      `);
      
      const existingColumns = result.rows.map(row => row.column_name);
      
      // Add minifig_count column if it doesn't exist
      if (!existingColumns.includes('minifig_count')) {
        console.log('Adding minifig_count column...');
        await client.query(`
          ALTER TABLE lego_sets 
          ADD COLUMN minifig_count INTEGER DEFAULT 0
        `);
      }
      
      // Add tags column if it doesn't exist
      if (!existingColumns.includes('tags')) {
        console.log('Adding tags column...');
        await client.query(`
          ALTER TABLE lego_sets 
          ADD COLUMN tags TEXT DEFAULT ''
        `);
      }
      
      // Add last_updated column if it doesn't exist
      if (!existingColumns.includes('last_updated')) {
        console.log('Adding last_updated column...');
        await client.query(`
          ALTER TABLE lego_sets 
          ADD COLUMN last_updated TIMESTAMP DEFAULT NOW()
        `);
      }
      
      // Commit transaction
      await client.query('COMMIT');
      console.log('✅ Successfully added new fields to lego_sets table!');
      
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('❌ Error during migration:', error);
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Failed to connect to database:', error);
  } finally {
    await pool.end();
  }
}

main().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
});