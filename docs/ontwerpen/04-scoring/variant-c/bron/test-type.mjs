// Typing on a part opens the picker with the typed character in it.   node test-type.mjs [chromium|webkit]
import { open } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, st, ok, act, K, T, M } = await open(eng);
await K('Enter'); await p.focus('#add-rule'); await K('Enter', 'ArrowDown', 'Enter');
await T('4'); ok('typing on an empty part opens the picker with what was typed', (await act()) === 'pk-in' && (await p.inputValue('#pk-in')) === '4', await p.inputValue('#pk-in').catch(() => ''));
await K('Enter'); ok('and Enter takes the number', await M('function (M) { var r = M.rules[M.rules.length - 1]; return r.e && r.e.at.value === "4"; }'));
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok');
await b.close(); process.exit(st.fails ? 1 : 0);
