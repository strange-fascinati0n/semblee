/** Generates the app's simple notification tones as WAV files. No licensed audio. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 22050;
const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../mobile/assets/sounds');

type Note = { freq: number; ms: number; gain?: number };

function render(notes: Note[]): Int16Array {
  const total = notes.reduce((sum, n) => sum + Math.round((n.ms / 1000) * RATE), 0);
  const samples = new Int16Array(total);
  let index = 0;
  for (const { freq, ms, gain = 0.9 } of notes) {
    const count = Math.round((ms / 1000) * RATE);
    for (let i = 0; i < count; i++) {
      const fade = Math.min(1, i / 220, (count - i) / 220);
      const wave = freq === 0 ? 0 : Math.sin((2 * Math.PI * freq * i) / RATE);
      samples[index++] = Math.round(wave * gain * fade * 32767);
    }
  }
  return samples;
}

function wav(samples: Int16Array): Buffer {
  const data = samples.length * 2;
  const buffer = Buffer.alloc(44 + data);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + data, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(data, 40);
  samples.forEach((sample, i) => buffer.writeInt16LE(sample, 44 + i * 2));
  return buffer;
}

function repeat(notes: Note[], times: number): Note[] {
  return Array.from({ length: times }, () => notes).flat();
}

const tones: Record<string, Note[]> = {
  alarm: repeat(
    [
      { freq: 960, ms: 400 },
      { freq: 640, ms: 400 },
    ],
    10,
  ),
  ring: repeat(
    [
      { freq: 1200, ms: 180 },
      { freq: 0, ms: 80 },
      { freq: 1200, ms: 180 },
      { freq: 0, ms: 560 },
    ],
    8,
  ),
  checkin: [
    { freq: 880, ms: 160, gain: 0.7 },
    { freq: 0, ms: 60 },
    { freq: 1175, ms: 240, gain: 0.7 },
  ],
  drill: [
    { freq: 523, ms: 260, gain: 0.5 },
    { freq: 659, ms: 260, gain: 0.5 },
    { freq: 784, ms: 380, gain: 0.5 },
  ],
};

mkdirSync(out, { recursive: true });
for (const [name, notes] of Object.entries(tones)) {
  writeFileSync(join(out, `${name}.wav`), wav(render(notes)));
}
console.log(`Wrote ${Object.keys(tones).length} tones to ${out}`);
