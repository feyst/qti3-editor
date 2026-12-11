import { describe, expect, it } from 'vitest';
import { applySolution, restoreAnswers, type SolutionTarget } from './solution';

type Answer = string | string[] | null;

/** An interaction that holds what it is given. */
function taking(id: string, answer: Answer): SolutionTarget {
  return { getAttribute: (n) => (n === 'response-identifier' ? id : null), response: answer };
}

/** An interaction whose setter does nothing: it keeps the candidate's answer. */
function ignoring(id: string, answer: Answer): SolutionTarget {
  return {
    getAttribute: (n) => (n === 'response-identifier' ? id : null),
    get response() {
      return answer;
    },
    set response(_value: Answer) {
      // ignored
    },
  };
}

/** An interaction that throws on a value from outside. */
function refusing(id: string, answer: Answer): SolutionTarget {
  return {
    getAttribute: (n) => (n === 'response-identifier' ? id : null),
    get response() {
      return answer;
    },
    set response(_value: Answer) {
      throw new Error('no');
    },
  };
}

// info§2.2.1: in the solution state the responses are "temporarily replaced by the correct values".
describe('the solution state in the interactions of the player (info§2.2.1)', () => {
  it('shows the correct value and gives the answer of the candidate back', () => {
    const single = taking('A', 'x');
    const multiple = taking('B', ['p']);
    const { shown, own } = applySolution([single, multiple], { A: ['y'], B: ['q', 'r'] });
    expect(shown).toEqual(['A', 'B']);
    expect(single.response).toBe('y');
    expect(multiple.response).toEqual(['q', 'r']);
    restoreAnswers(own);
    expect(single.response).toBe('x');
    expect(multiple.response).toEqual(['p']);
  });

  it('does not count an interaction that ignores or refuses the value', () => {
    const quiet = ignoring('A', 'x');
    const loud = refusing('B', ['p']);
    const { shown, own } = applySolution([quiet, loud], { A: ['y'], B: ['q'] });
    expect(shown).toEqual([]);
    expect(own.size).toBe(0);
    expect(quiet.response).toBe('x');
  });

  it('leaves an interaction without a correct value alone', () => {
    const none = taking('A', 'x');
    expect(applySolution([none], { A: [], B: ['q'] }).shown).toEqual([]);
    expect(none.response).toBe('x');
  });

  it('accepts another order of the same values, but not when nothing can have changed', () => {
    // The player lists the chosen values in its own order.
    const reordering: SolutionTarget = (() => {
      let held: Answer = ['p'];
      return {
        getAttribute: () => 'A',
        get response() {
          return held;
        },
        set response(v: Answer) {
          held = Array.isArray(v) ? [...v].sort() : v;
        },
      };
    })();
    expect(applySolution([reordering], { A: ['r', 'q'] }).shown).toEqual(['A']);
    // An order that ignores the value keeps the candidate's order of the same values.
    const order = ignoring('B', ['q', 'r']);
    expect(applySolution([order], { B: ['r', 'q'] }).shown).toEqual([]);
  });
});
