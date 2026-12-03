import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { passwordHash } from '../server/auth.mjs';
import { OFERTAS_RECONFIRMABLES } from '../src/shared/ofertas.ts';
import { VIGENCIA_DIAS } from '../src/shared/reglas.ts';
import { buildSql, demoAccounts } from './datos-demo.mjs';

const remote = process.argv.includes('--remote');
const target = remote ? 'remoto' : 'local';
const credentialsPath = `.demo-credentials-${target}.json`;
const key = () => randomBytes(24).toString('base64url');
const list = demoAccounts();
const credentials = existsSync(credentialsPath) ? JSON.parse(readFileSync(credentialsPath, 'utf8')) : {};
let credentialsChanged = false;
for (const [id] of list) {
  if (credentials[id]) continue;
  credentials[id] = { email: `${id}@mallki.example`, password:key() };
  credentialsChanged = true;
}
if (credentialsChanged) writeFileSync(credentialsPath, JSON.stringify(credentials, null, 2), { mode:0o600 });

if (!remote && !existsSync('.dev.vars')) writeFileSync('.dev.vars', `AUTH_PEPPER=${key()}${key()}\n`, { flag: 'wx' });
const pepper = process.env.AUTH_PEPPER || (!remote && /^AUTH_PEPPER=(.+)$/m.exec(readFileSync('.dev.vars', 'utf8'))?.[1]);
if (!pepper) throw new Error('Carga el mismo AUTH_PEPPER del Worker en el entorno del proceso de semillas.');

const now = Math.floor(Date.now() / 1000);
const accounts = await Promise.all(list.map(async ([id,name,business,role,founder = null]) => {
  const { email, password } = credentials[id];
  return [id,email,name,business,role,await passwordHash(password,pepper),founder];
}));
const { sql } = buildSql({ now, accounts });

if (process.argv.includes('--refresh-offers')) {
  // El escenario de harinas deja vencida a propósito la oferta de Wayna para mostrar la vigencia.
  const offerIds = OFERTAS_RECONFIRMABLES.map((id) => `'${id.replaceAll("'", "''")}'`);
  sql.push(`UPDATE offers SET confirmed_at=${now} WHERE id IN (${offerIds.join(',')})
    AND enabled=1 AND confirmed_at<=${now-(VIGENCIA_DIAS-3)*86400}
    AND supplier_id IN (SELECT id FROM suppliers WHERE enabled=1)
    AND product_id IN (SELECT id FROM products WHERE active=1);`);
}

const sqlFile = `.seed.${target}.sql`;
writeFileSync(sqlFile, sql.join('\n'), { encoding: 'utf8' });
execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute',
  'DB', remote ? '--remote' : '--local', '--file', sqlFile, '--yes',
  ...(!remote && process.env.MALLKI_PERSIST ? ['--persist-to',process.env.MALLKI_PERSIST] : [])], { stdio: 'inherit' });
console.log(`Semilla ${target} aplicada. Accesos en ${credentialsPath}.`);
