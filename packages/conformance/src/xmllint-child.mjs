// One-shot child process for xmllint-wasm (see src/xmllint-run.ts for why it exists).
// Protocol: the parent sends one job ({ xml, schema, preload, initialMemoryPages, maxMemoryPages })
// and gets exactly one reply: { ok: true, errors } or { ok: false, message, code }. Then we exit.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { validateXML } = require('xmllint-wasm');

process.once('message', async (job) => {
  let reply;
  try {
    const r = await validateXML(job);
    reply = { ok: true, errors: r.errors };
  } catch (e) {
    reply = {
      ok: false,
      message: e instanceof Error ? e.message : String(e),
      code: e && typeof e === 'object' && 'code' in e ? e.code : undefined,
    };
  }
  process.send(reply, () => process.exit(0));
});
