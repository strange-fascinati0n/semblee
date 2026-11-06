/**
 * Sends a real TEST alert after a countdown, so one device can receive it with the app closed.
 * Run by the owner. It prompts in the terminal and never stores or prints the password.
 */
import { createInterface } from 'node:readline/promises';

const API = process.env.ALERT_API_URL ?? 'https://semblee-api.vercel.app';
const COUNTDOWN_SECONDS = 30;
const MESSAGE = 'Push test. Please ignore.';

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

const headers = { 'Content-Type': 'application/json', Origin: 'semblee://' };

async function signIn(username: string, password: string): Promise<string> {
  const response = await fetch(`${API}/api/auth/sign-in/username`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new Error(`Sign-in failed with status ${response.status}.`);
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const username = (await rl.question('Admin username: ')).trim().toLowerCase();
  rl.close();
  const password = await askHidden('Password (hidden): ');
  const cookie = await signIn(username, password);

  console.log('Signed in. Close the app now: swipe it away from Recents. Do not force stop it.');
  for (let left = COUNTDOWN_SECONDS; left > 0; left -= 5) {
    console.log(`Sending in ${left} s...`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  const response = await fetch(`${API}/api/alerts`, {
    method: 'POST',
    headers: { ...headers, Cookie: cookie },
    body: JSON.stringify({ type: 'other', severity: 'advisory', message: MESSAGE }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Failed with status ${response.status}.`);
  }
  console.log(`Alert sent at ${new Date().toLocaleTimeString()}. Watch the emulator.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
