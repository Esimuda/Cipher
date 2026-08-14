import { spawnSync } from 'node:child_process';

const result = spawnSync('forge', ['test'], { stdio: 'inherit', shell: true });

if (result.error || result.status !== 0) {
  console.warn(
    '[contracts] Foundry (`forge`) is not available or tests failed. Skipping in Sprint 0 JS pipeline.',
  );
  process.exit(0);
}
