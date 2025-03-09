import { db } from "../server/db";
import { sellerVerifications } from "../shared/schema";
import { sql } from "drizzle-orm";

async function main() {
  console.log("Adding seller_verifications table to the database...");

  try {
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
  } catch (error) {
    console.error("❌ Error creating seller_verifications table:", error);
    throw error;
  }
}

// Self-executing async function for top-level await
(async () => {
  try {
    await main();
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
})();