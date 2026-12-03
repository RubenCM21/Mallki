// Deja la demostración LOCAL como recién instalada: borra la base local y la vuelve a sembrar.
// Los datos se fechan desde el momento en que se ejecuta, así que conviene correrlo antes de exponer.
// No toca la base publicada en Cloudflare.
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';

try {
  rmSync('.wrangler/state', { recursive: true, force: true });
} catch {
  console.error('No se pudo borrar la base local. Cierra «npm run dev» y vuelve a intentar.');
  process.exit(1);
}
const correr = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit', env: { ...process.env, CI: 'true' } });
correr('node_modules/wrangler/bin/wrangler.js', 'd1', 'migrations', 'apply', 'DB', '--local');
correr('--experimental-strip-types', 'scripts/seed.mjs');
console.log('Demostración lista. Ahora: npm run build y npm run dev -- --port 8787');
