/**
 * Sends a real ring to one student after a countdown, so one device can stay signed in as that
 * student while the adviser's ring comes from here. Run by the owner. It prompts in the terminal
 * and never stores or prints the password.
 */
import { createInterface } from 'node:readline/promises';

const API = process.env.ALERT_API_URL ?? 'https://semblee-api.vercel.app';
const COUNTDOWN_SECONDS = 30;

type Student = { id: string; firstName: string; lastName: string };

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

async function get<T>(path: string, cookie: string): Promise<T> {
  const response = await fetch(`${API}${path}`, { headers: { ...headers, Cookie: cookie } });
  if (!response.ok) throw new Error(`${path} failed with status ${response.status}.`);
  return (await response.json()) as T;
}

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const username = (await rl.question('Adviser username: ')).trim().toLowerCase();
  rl.close();
  const password = await askHidden('Password (hidden): ');
  const cookie = await signIn(username, password);

  const me = await get<{ classId: string | null }>('/api/me', cookie);
  if (!me.classId) throw new Error('This account has no class.');
  const roster = await get<{ students: Student[] }>(`/api/roster/${me.classId}`, cookie);
  roster.students.forEach((student, index) => {
    console.log(`${index + 1}. ${student.firstName} ${student.lastName}`);
  });

  const pick = createInterface({ input: process.stdin, output: process.stdout });
  const choice = Number(await pick.question('Ring which number? '));
  pick.close();
  const student = roster.students[choice - 1];
  if (!student) throw new Error('That number is not on the list.');

  console.log('Close the app now: swipe it away from Recents. Do not force stop it.');
  for (let left = COUNTDOWN_SECONDS; left > 0; left -= 5) {
    console.log(`Ringing in ${left} s...`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  const response = await fetch(`${API}/api/ring`, {
    method: 'POST',
    headers: { ...headers, Cookie: cookie },
    body: JSON.stringify({ studentId: student.id }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message ?? `Failed with status ${response.status}.`);
  }
  const result = (await response.json()) as { alertsOff: boolean };
  console.log(`Ring sent at ${new Date().toLocaleTimeString()}. Watch the emulator.`);
  if (result.alertsOff) console.log('Note: this student has alerts turned off.');
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
