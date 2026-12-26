// One-shot child process for xmllint-wasm (see index.mjs for why it exists).
// Protocol: the parent sends one job ({ xml, schema, preload, initialMemoryPages, maxMemoryPages })
// and gets exactly one reply: { ok: true, result } or { ok: false, message, code }. The parent then
// disconnects, and we exit.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { validateXML } = require('xmllint-wasm');

process.once('message', async (job) => {
  let reply;
  try {
    const r = await validateXML(job);
    reply = { ok: true, result: r };
  } catch (e) {
    reply = {
      ok: false,
      message: e instanceof Error ? e.message : String(e),
      code: e && typeof e === 'object' && 'code' in e ? e.code : undefined,
    };
  }
  // Not exit after send: the parent can see the exit before it has read the reply. It disconnects
  // when it has the reply.
  process.once('disconnect', () => process.exit(0));
  process.send(reply);
});
