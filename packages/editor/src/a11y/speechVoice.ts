import { readAs, type ItemDocument, type ReadAsBlock } from '@qti3-editor/qti-model';
import { ssmlPauseMs, ssmlRateNumber } from './speechSsml';
import type { ReadMode, Utterance } from './speechRead';

/**
 * The voice (ADR 0043): what `readAs` (qti-model) says per block, and the Web Speech API of the
 * browser or the system (speechSynthesis). Browser voices take no SSML, so rate and pause are
 * mapped and phonemes are ignored; the "Will say" / "The voice reads" text is always shown.
 */

/** The blocks of the item body as a voice reads them (`readAs`, the one shared function). */
export function voiceBlocks(item: ItemDocument, mode: ReadMode): readonly ReadAsBlock[] {
  return readAs(item.root, {
    reader: mode === 'tool' ? 'computer-read-aloud' : 'screen-reader',
    supports: mode === 'tool' ? ['spoken'] : [],
  }).blocks;
}

/** Utterances for the browser voice from the segments of a block: rate per text, pauses in ms. */
export function utterancesOfSegments(segments: ReadAsBlock['segments']): Utterance[] {
  const out: Utterance[] = [];
  let pause = 0;
  for (const s of segments) {
    if (s.kind === 'pause') {
      pause += ssmlPauseMs({ strength: s.strength, time: s.time });
      continue;
    }
    if (s.text.trim() === '') continue;
    out.push({
      text: s.text.trim(),
      rate: ssmlRateNumber(s.rate),
      pauseBefore: pause,
      ...(s.lang ? { lang: s.lang } : {}),
    });
    pause = 0;
  }
  return out;
}

/**
 * *Listen as written*: the line at normal speed. Words with their own language are said apart, so
 * the voice gets that language (WCAG 3.1.2).
 */
export function utterancesAsWritten(block: Pick<ReadAsBlock, 'spoken' | 'segments'>): Utterance[] {
  if (!block.segments.some((s) => s.kind === 'text' && s.lang))
    return [{ text: block.spoken.trim(), rate: 1, pauseBefore: 0 }];
  return utterancesOfSegments(block.segments).map((u) => ({ ...u, rate: 1, pauseBefore: 0 }));
}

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
 * `lang` is the language of the item (never guessed here), for every utterance that has none of its
 * own; a voice is chosen by the browser.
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
      const own = u.lang ?? lang;
      if (own) utter.lang = own;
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
