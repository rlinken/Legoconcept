import pg from 'pg';
import crypto from 'crypto';
import util from 'util';

const { Pool } = pg;
const scryptAsync = util.promisify(crypto.scrypt);

// Hash a password with a random salt
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64));
  return `${buf.toString("hex")}.${salt}`;
}

async function main() {
  console.log("Connecting to database...");
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
  
  try {
    console.log("Creating test user...");
    
    // Create a test user with simple credentials
    const username = "test";
    const password = "test123";
    const email = "test@example.com";
    
    // Hash the password
    const hashedPassword = await hashPassword(password);
    
    // Check if user already exists
    const userCheck = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
    
    if (userCheck.rows.length > 0) {
      console.log(`User ${username} already exists with ID: ${userCheck.rows[0].id}`);
      console.log(`\nLogin credentials:\nUsername: ${username}\nPassword: ${password}`);
      return;
    }
    
    // Insert the user
    const result = await pool.query(
      'INSERT INTO users (username, password, email, created_at) VALUES ($1, $2, $3, NOW()) RETURNING id',
      [username, hashedPassword, email]
    );
    
    console.log(`Created user ${username} with ID: ${result.rows[0].id}`);
    console.log(`\nLogin credentials:\nUsername: ${username}\nPassword: ${password}`);
    
  } catch (error) {
    console.error("Error creating test user:", error);
  } finally {
    await pool.end();
  }
}

main();