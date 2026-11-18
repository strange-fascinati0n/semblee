/**
 * Starts a real class drill as the adviser after a countdown, so one device can stay signed in
 * as a student while the drill comes from here. Press Enter to end it. Run by the owner. It
 * prompts in the terminal and never stores or prints the password.
 */
import { createInterface } from 'node:readline/promises';

const API = process.env.ALERT_API_URL ?? 'https://semblee-api.vercel.app';
const COUNTDOWN_SECONDS = 30;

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

async function post<T>(path: string, cookie: string, body: unknown): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { ...headers, Cookie: cookie },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(error.message ?? `${path} failed with status ${response.status}.`);
  }
  return (await response.json()) as T;
}

async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim();
}

async function main() {
  const username = (await ask('Adviser username: ')).toLowerCase();
  const password = await askHidden('Password (hidden): ');
  const cookie = await signIn(username, password);

  const wait = (await ask('Close the app first for a closed-app test? (y/N) ')).toLowerCase();
  if (wait === 'y') {
    console.log('Close the app now: swipe it away from Recents. Do not force stop it.');
    for (let left = COUNTDOWN_SECONDS; left > 0; left -= 5) {
      console.log(`Starting the drill in ${left} s...`);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }

  const { drill } = await post<{ drill: { id: string } }>('/api/drills', cookie, {
    scope: 'class',
  });
  console.log(`Class drill started at ${new Date().toLocaleTimeString()}. Watch the emulator.`);

  await ask('Press Enter to end the drill (or Ctrl+C to leave it running)... ');
  await post(`/api/drills/${drill.id}/end`, cookie, {});
  console.log(`Drill ended at ${new Date().toLocaleTimeString()}.`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
