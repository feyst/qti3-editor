import { ENDATTEMPT_TEXTS } from './texts-endattempt';
import { MEDIA_TEXTS } from './texts-media';
import { PCI_TEXTS } from './texts-pci';
import { PICTURE_TEXTS } from './texts-picture';
import { SCORING_TEXTS } from './texts-scoring';
import { SLIDER_TEXTS } from './texts-slider';

/**
 * English source texts of the interactions of step 3c (overige.md): slider, media, drawing,
 * upload, end attempt, custom and PCI, plus the shared scoring choice and the sentence group.
 * Every sentence is one key with named placeholders (`{{lowest}}`).
 */
export const OVERIGE_TEXTS: Record<string, string> = {
  'editor.ix.sentence.group': 'What happens, as a sentence with fields',
  ...SCORING_TEXTS,
  ...SLIDER_TEXTS,
  ...MEDIA_TEXTS,
  ...ENDATTEMPT_TEXTS,
  ...PCI_TEXTS,
  ...PICTURE_TEXTS,
};
