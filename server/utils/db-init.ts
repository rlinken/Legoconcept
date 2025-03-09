import { db } from "../db";
import { sql } from "drizzle-orm";

/**
 * Ensures all required database tables are created
 * This runs on server startup to handle missing tables
 */
export async function ensureDbTables() {
  try {
    // Check if seller_verifications table exists
    const checkTable = await db.execute(sql`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public'
        AND table_name = 'seller_verifications'
      );
    `);
    
    // Type-safe way to check if the table exists
    const result = checkTable as unknown as { exists: boolean }[];
    const tableExists = result.length > 0 && result[0].exists === true;
    
    if (!tableExists) {
      console.log("Creating missing seller_verifications table...");
      
      // Create the seller_verifications table
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS seller_verifications (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) UNIQUE,
          status TEXT NOT NULL DEFAULT 'pending',
          submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          reviewed_at TIMESTAMP,
          reviewed_by INTEGER REFERENCES users(id),
          identity_verified BOOLEAN DEFAULT FALSE,
          address_verified BOOLEAN DEFAULT FALSE,
          inventory_verified BOOLEAN DEFAULT FALSE,
          rejection_reason TEXT,
          full_name TEXT NOT NULL,
          date_of_birth TEXT NOT NULL,
          document_type TEXT NOT NULL,
          document_id TEXT NOT NULL,
          document_expiry TEXT,
          address JSONB NOT NULL,
          identity_document_url TEXT NOT NULL,
          address_document_url TEXT NOT NULL,
          inventory_photo_url TEXT NOT NULL,
          notes TEXT,
          admin_notes TEXT,
          verification_data JSONB,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      
      console.log("✅ seller_verifications table created successfully!");
    } else {
      console.log("All required database tables exist");
    }
    
    return true;
  } catch (error) {
    console.error("❌ Error ensuring database tables:", error);
    throw error;
  }
}