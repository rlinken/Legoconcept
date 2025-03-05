import pg from 'pg';
const { Pool } = pg;

async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  try {
    console.log('Creating collection_shares table...');
    
    // Check if table exists first
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'collection_shares'
      );
    `);
    
    if (tableCheck.rows[0].exists) {
      console.log('collection_shares table already exists, skipping creation');
    } else {
      // Create the collection_shares table
      await pool.query(`
        CREATE TABLE collection_shares (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          share_token TEXT NOT NULL UNIQUE,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          expires_at TIMESTAMP NOT NULL,
          last_accessed_at TIMESTAMP
        );
      `);
      
      // Create an index on share_token for quick lookups
      await pool.query(`
        CREATE INDEX collection_shares_token_idx ON collection_shares(share_token);
      `);
      
      console.log('Successfully created collection_shares table');
    }
  } catch (err) {
    console.error('Error during migration:', err);
  } finally {
    await pool.end();
  }
}

main();