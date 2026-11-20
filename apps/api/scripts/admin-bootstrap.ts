/**
 * Creates a school's first production admin. Run by the owner; the password is never shown or
 * stored. Leave the school code blank for the first school (TagSci), as before.
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

const API = process.env.BOOTSTRAP_API_URL ?? 'https://semblee-api.vercel.app';

function readToken(): string {
  const file = join(homedir(), '.config/semblee-bootstrap/bootstrap.env');
  const match = readFileSync(file, 'utf8').match(/^BOOTSTRAP_TOKEN=(.+)$/m);
  if (!match) throw new Error('No bootstrap token found.');
  return match[1]!.trim();
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    let value = '';
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\r' || char === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') process.exit(1);
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else value += char;
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const username = (await rl.question('Username (e.g. nsantos): ')).trim().toLowerCase();
  const displayName = (await rl.question('Display name (e.g. Nurse Santos): ')).trim();
  const code = (await rl.question('New school code (e.g. srcc; blank for TagSci): '))
    .trim()
    .toLowerCase();
  let school: { name: string; code: string; grades: number[] } | undefined;
  if (code) {
    const name = (await rl.question('School full name: ')).trim();
    const grades = (await rl.question('Grades, comma-separated (e.g. 7,8,9,10,11,12): '))
      .split(',')
      .map((grade) => Number(grade.trim()))
      .filter((grade) => grade > 0);
    school = { name, code, grades };
  }
  rl.close();
  const password = await askHidden('Password (hidden; 8+ characters, a letter and a number): ');
  const again = await askHidden('Password again: ');
  if (password !== again) throw new Error('The passwords do not match.');

  const response = await fetch(`${API}/api/bootstrap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${readToken()}` },
    body: JSON.stringify({ username, displayName, password, school }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Failed with status ${response.status}.`);
  }
  console.log(`Admin account "${username}" created. You can sign in on the app now.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
