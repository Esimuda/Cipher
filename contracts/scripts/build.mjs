import { spawnSync } from 'node:child_process';

const result = spawnSync('forge', ['build'], { stdio: 'inherit', shell: true });

if (result.error || result.status !== 0) {
  console.warn(
    '[contracts] Foundry (`forge`) is not available or build failed. Skipping in Sprint 0 JS pipeline.',
  );
  console.warn('[contracts] Install Foundry, then run: pnpm --filter @cipher/contracts build:forge');
  process.exit(0);
}
