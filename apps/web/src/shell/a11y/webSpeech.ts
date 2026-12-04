import type { Utterance } from '@qti3-editor/editor';

/**
 * The Web Speech API of the browser or the system (speechSynthesis). Browser voices take no SSML,
 * so rate and pause are mapped and phonemes are ignored; the "Will say" text is always shown.
 */

export function speechAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window
  );
}

let timer: ReturnType<typeof setTimeout> | null = null;
let generation = 0;

export function stopSpeaking(): void {
  generation += 1;
  if (timer !== null) clearTimeout(timer);
  timer = null;
  if (speechAvailable()) window.speechSynthesis.cancel();
}

/**
 * Speaks the utterances one after the other. `onEnd` is called when all are said or on stop.
 * `lang` is the language of the item (never guessed here); a voice is chosen by the browser.
 */
export function speak(list: readonly Utterance[], lang: string | null, onEnd: () => void): boolean {
  if (!speechAvailable() || list.length === 0) {
    onEnd();
    return false;
  }
  stopSpeaking();
  const mine = generation;
  const next = (i: number): void => {
    if (mine !== generation) return;
    const u = list[i];
    if (!u) {
      onEnd();
      return;
    }
    const say = () => {
      if (mine !== generation) return;
      const utter = new SpeechSynthesisUtterance(u.text);
      utter.rate = u.rate;
      if (lang) utter.lang = lang;
      utter.onend = () => {
        next(i + 1);
      };
      utter.onerror = () => {
        if (mine === generation) onEnd();
      };
      window.speechSynthesis.speak(utter);
    };
    if (u.pauseBefore > 0) timer = setTimeout(say, u.pauseBefore);
    else say();
  };
  next(0);
  return true;
}
