/**
 * Syntax check of a regular expression in the language of XML Schema Part 2, Appendix F
 * (info§5.48.4, §5.104.1 refer to it). Not JavaScript: `^` and `$` are ordinary characters, `\i`
 * `\c` `\I` `\C` exist, and a character class can subtract another (`[a-z-[aeiou]]`). Returns the
 * reason a pattern is not valid, or `undefined` when it is. Block names (`\p{IsGreek}`) are
 * accepted as written; the category names are checked.
 */

const CATEGORIES = new Set([
  'L',
  'Lu',
  'Ll',
  'Lt',
  'Lm',
  'Lo',
  'M',
  'Mn',
  'Mc',
  'Me',
  'N',
  'Nd',
  'Nl',
  'No',
  'P',
  'Pc',
  'Pd',
  'Ps',
  'Pe',
  'Pi',
  'Pf',
  'Po',
  'Z',
  'Zs',
  'Zl',
  'Zp',
  'S',
  'Sm',
  'Sc',
  'Sk',
  'So',
  'C',
  'Cc',
  'Cf',
  'Co',
  'Cn',
]);

class Fail extends Error {}

export function xsdRegexError(pattern: string): string | undefined {
  let i = 0;
  const fail = (why: string): never => {
    throw new Fail(`${why} at position ${String(i)}`);
  };
  const peek = (): string | undefined => pattern[i];

  function escape(inClass: boolean): void {
    i++; // the backslash
    const c = peek();
    if (c === undefined) return fail('a backslash at the end');
    if (c === 'p' || c === 'P') {
      i++;
      if (peek() !== '{') return fail('a category escape needs a name in braces');
      const end = pattern.indexOf('}', i);
      if (end < 0) return fail('a category name is not closed');
      const name = pattern.slice(i + 1, end);
      if (!CATEGORIES.has(name) && !/^Is[A-Za-z0-9-]+$/.test(name))
        return fail(`unknown category "${name}"`);
      i = end + 1;
      return;
    }
    if ('nrt\\|.-^?*+{}()[]'.includes(c)) {
      i++;
      return;
    }
    if ('sSiIcCdDwW'.includes(c)) {
      i++;
      return;
    }
    return fail(`unknown escape \\${c}${inClass ? ' in a character class' : ''}`);
  }

  function charClass(): void {
    i++; // [
    if (peek() === '^') i++;
    let items = 0;
    for (;;) {
      const c = peek();
      if (c === undefined) return fail('missing ]');
      if (c === ']') {
        if (items === 0) return fail('empty character class');
        i++;
        return;
      }
      if (c === '-' && pattern[i + 1] === '[') {
        i++;
        charClass();
        if (peek() !== ']') return fail('a subtracted class must end the class');
        i++;
        return;
      }
      if (c === '[') return fail('"[" inside a character class must be escaped');
      let lo: boolean;
      if (c === '\\') {
        const n = pattern[i + 1];
        escape(true);
        lo = n !== undefined && 'nrt\\|.-^?*+{}()[]'.includes(n);
      } else {
        i++;
        lo = true;
      }
      items++;
      if (lo && peek() === '-' && pattern[i + 1] !== '[' && pattern[i + 1] !== ']') {
        const from = pattern[i - 1];
        i++;
        const hi = peek();
        if (hi === undefined) return fail('missing range end');
        if (hi === '\\') {
          const n = pattern[i + 1];
          if (n === undefined || !'nrt\\|.-^?*+{}()[]'.includes(n))
            return fail('a range ends in a single character');
          escape(true);
        } else i++;
        const to = hi === '\\' ? undefined : hi;
        if (from !== undefined && to !== undefined && from > to) return fail('range out of order');
      }
    }
  }

  function quantifier(): void {
    const c = peek();
    if (c === '?' || c === '*' || c === '+') {
      i++;
      return;
    }
    if (c === '{') {
      const m = /^\{(\d+)(?:(,)(\d*))?\}/.exec(pattern.slice(i));
      if (!m) return fail('a bad quantity');
      const min = Number(m[1]);
      if (m[2] !== undefined && m[3] !== '' && Number(m[3]) < min)
        return fail('quantity maximum below minimum');
      i += m[0].length;
    }
  }

  function atom(): void {
    const c = peek();
    if (c === '(') {
      i++;
      regExp();
      if (peek() !== ')') return fail('missing )');
      i++;
    } else if (c === '[') charClass();
    else if (c === '\\') escape(false);
    else if (c === '.') i++;
    else if (c !== undefined && '?*+{}'.includes(c)) return fail(`"${c}" has nothing to repeat`);
    else if (c !== undefined && c === ']') return fail('"]" must be escaped');
    else i++;
  }

  function branch(): void {
    for (;;) {
      const c = peek();
      if (c === undefined || c === '|' || c === ')') return;
      atom();
      quantifier();
    }
  }

  function regExp(): void {
    branch();
    while (peek() === '|') {
      i++;
      branch();
    }
  }

  try {
    regExp();
    if (i < pattern.length) return fail('an unmatched )');
    return undefined;
  } catch (e) {
    if (e instanceof Fail) return e.message;
    throw e;
  }
}
