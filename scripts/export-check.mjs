// Bundles the Android app into a temp folder to prove it builds, then removes the output.
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = mkdtempSync(join(tmpdir(), 'semblee-export-'));
try {
  execSync(`npx expo export --platform android --output-dir "${out}"`, {
    cwd: 'apps/mobile',
    stdio: 'inherit',
  });
} finally {
  rmSync(out, { recursive: true, force: true });
}
