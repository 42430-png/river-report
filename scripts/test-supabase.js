import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const env = loadEnv('development', projectRoot, 'VITE_');
const url = env.VITE_SUPABASE_URL?.trim();
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

if (!url || !key) {
  console.error('Supabase configuration check failed: required VITE_ variables are missing or empty.');
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(url);
} catch {
  console.error('Supabase configuration check failed: the URL is invalid.');
  process.exit(1);
}

if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
  console.error('Supabase configuration check failed: the URL must use HTTP or HTTPS.');
  process.exit(1);
}

let keyRole;
try {
  const jwtPayload = key.split('.')[1];
  keyRole = jwtPayload
    ? JSON.parse(Buffer.from(jwtPayload, 'base64url').toString('utf8')).role
    : undefined;
} catch {
  keyRole = undefined;
}

const isPublishable = key.startsWith('sb_publishable_') || keyRole === 'anon';
const isPrivate = key.startsWith('sb_secret_') || keyRole === 'service_role';
if (!isPublishable || isPrivate) {
  console.error('Supabase configuration check failed: use a publishable key (or legacy anon key).');
  process.exit(1);
}

console.log('Environment: required Vite variables loaded; URL and publishable-key checks passed.');

const supabase = createClient(url, key);
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 15000);

try {
  const { error } = await supabase
    .from('reports')
    .select('*', { head: true })
    .limit(0)
    .abortSignal(controller.signal);

  if (error) {
    const status = Number.isInteger(error.status) ? `HTTP ${error.status}` : 'HTTP status unavailable';
    const hasDatabaseCode = /^[A-Z0-9]{5,12}$/.test(error.code ?? '');
    const code = hasDatabaseCode ? error.code : 'code unavailable';
    const context = [error.message, error.details, error.hint]
      .filter((value) => typeof value === 'string')
      .join(' ')
      .toLowerCase();
    const category = !Number.isInteger(error.status) && !hasDatabaseCode
      ? 'no HTTP response (network or client failure)'
      : /does not exist|could not find|pgrst205|42p01/.test(context)
        ? 'table missing or unavailable'
        : /permission denied|not allowed|42501|unauthorized|forbidden/.test(context)
          ? 'permission or authorization error'
          : 'request error';
    console.error(`Reports table check failed (${category}, ${status}, database code ${code}); no report rows were requested.`);
    process.exitCode = 1;
  } else {
    console.log('Reports table: accessible; HEAD request returned no report rows.');
  }
} catch {
  console.error('Supabase connection check failed; response details were suppressed.');
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
}
