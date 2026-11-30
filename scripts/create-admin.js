// Creates the dashboard admin, or resets its password if the email exists.
// Usage: npm run create-admin -- you@example.com
import readline from 'node:readline';
import bcrypt from 'bcryptjs';
import { query } from '../src/lib/db.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes('@')) {
  console.error('Usage: npm run create-admin -- you@example.com');
  process.exit(1);
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.includes(prompt)) process.stdout.write(s);
    };
    rl.question(prompt, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

const password = await askHidden('Password (12 characters minimum): ');
if (password.length < 12) {
  console.error('Password too short.');
  process.exit(1);
}
const confirm = await askHidden('Repeat password: ');
if (confirm !== password) {
  console.error('Passwords do not match.');
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
await query(
  `INSERT INTO admin_users (email, password_hash) VALUES ($1, $2)
   ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
  [email, hash],
);
console.log(`Admin ready: ${email}`);
