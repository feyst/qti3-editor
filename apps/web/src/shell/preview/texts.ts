import { DEFAULT_ACCESS_WORDS, type AccessWords } from '@qti3-editor/preview-citolab';
import { rp } from '@qti3-editor/qti-model';
import { editorT } from '../editorTexts';

/**
 * UI texts of Try it (`tryView.*`, ADR 0052). English is the source language. What the engine
 * reports comes from `previewMessagesEn` and `responseMessagesEn` in `packages/qti-model` (see
 * `TRY_ENGINE_TEXTS` below); no text here repeats one of those.
 */
export const TRY_VIEW_TEXTS = {
  // Names for the inputs of the player that the question itself gives no name (WCAG 4.1.2).
  'tryView.drawing':
    'This preview player cannot draw: you see only the picture, and the answer stays empty.',
  'tryView.pci.notRun': 'This custom question is not shown: its module has not been run.',
  'tryView.pci.warning':
    'This question has a module: a program in the package. It runs apart from the editor: it cannot reach your work, your files or the internet.',
  'tryView.pci.run': 'Run the module',
  'tryView.pci.running':
    'The modules of this package run. A question stays hidden when its module file is not in the package.',
  'tryView.input.textEntry': 'Answer',
  'tryView.input.extendedText': 'Answer',
  'tryView.input.slider': 'Slider',
  'tryView.input.upload': 'Choose a file',
  'tryView.input.noValue': 'No value',
  // Choices, places and keys the player does not name itself (preview-citolab `access.ts`).
  'tryView.access.answer': 'Answer {n}',
  'tryView.access.emptyAnswer': 'Empty answer',
  'tryView.access.area': 'Area {n}',
  'tryView.access.gap': 'Gap {n}',
  'tryView.access.position': 'Position {n}',
  'tryView.access.pairPlace': 'Pair {n}, place {m}',
  'tryView.access.empty': '{name}, empty',
  'tryView.access.holds': '{name}: {m}',
  'tryView.access.inOrder': '{name}, number {n} in your order',
  'tryView.access.joined': '{name}, joined to {m}',
  'tryView.access.dragHint':
    'Press Space or Enter to pick up an answer, the arrow keys to choose a place, Space, Enter or Tab to put it there, Escape to cancel.',
  'tryView.access.joinHint':
    'Press Enter on two areas to join them. Delete removes the lines of an area.',
  'tryView.access.pickedUp': 'Picked up {name}.',
  'tryView.access.over': 'Over {name}.',
  'tryView.access.placed': '{name} put in {m}.',
  'tryView.access.notPlaced': '{name} put back.',
  'tryView.access.point':
    'Point on the picture. Arrow keys move it, with Shift in small steps. Enter places a point, Delete removes the last one.',
  'tryView.access.pointAt': '{x} across, {y} down.',
  'tryView.access.pointPlaced': 'Point placed at {x} across, {y} down.',
  'tryView.access.pointRemoved': 'Point removed.',
  'tryView.access.pointsFull': 'No more points. Delete removes one.',
  'tryView.access.removePoint': 'Remove the point at {x} across, {y} down',
  'tryView.access.chooseAnswer': 'Choose an answer',
  'tryView.access.nothingChosen': 'nothing chosen',
  'tryView.sentence.lead': 'You preview this as a student with {{attempts}}, {{feedback}}.',
  'tryView.sentence.adaptive':
    'You preview this as a student, {{feedback}}. The question repeats itself until it is done.',
  'tryView.sentence.attempts_one': '{{count}} attempt',
  'tryView.sentence.attempts_other': '{{count}} attempts',
  'tryView.sentence.attemptsAny': 'as many attempts as wanted',
  'tryView.sentence.feedbackOn': 'with feedback',
  'tryView.sentence.feedbackOff': 'without feedback after the last attempt',
  'tryView.sentence.validate': 'An answer that is not valid is refused.',
  'tryView.sentence.outside': 'Values from outside: {{list}}.',
  'tryView.sentence.change': 'Change…',
  // The name of the player is in About, not here (first-use walkthrough 2026-12-23, H7).
  'tryView.onePlayer': 'Another player may place and style the question differently.',
  'tryView.notRendered': 'The player could not show this question.',
  'tryView.notStarted': 'The preview could not start: {{error}}',
  'tryView.sharedMissing_one':
    'The shared text “{{list}}” is not in the package, so the preview cannot show it.',
  'tryView.sharedMissing_other':
    'The shared texts {{list}} are not in the package, so the preview cannot show them.',
  'tryView.restarted': 'The preview started again with the new settings.',
  'tryView.startedAgain': 'The preview started again.',
  'tryView.emptyScoreSolved':
    'The question now gives 0 when the score is empty. The preview started again.',
  'tryView.invalid': 'This answer cannot be handed in yet.',
  'tryView.over': 'The preview is over: no attempts are left.',
  // An adaptive item has no number of attempts: its rules say when it is done (info§2.2.2.3).
  'tryView.overAdaptive': 'The preview is over: the question is done.',
  'tryView.ended': 'The preview is over: you ended it.',
  'tryView.endSitting': 'End the preview',
  'tryView.endSittingHint':
    'This question decides itself when it is done. A student can also stop before that.',
  'tryView.noReview':
    'The student does not see the question again: looking back is off in this preview.',
  'tryView.showSolution': 'Show the solution',
  'tryView.hideSolution': 'Hide the solution',
  'tryView.solution.inQuestion':
    'The question shows the correct answers now, not those of the student.',
  'tryView.solution.title': 'The solution',
  'tryView.solution.value': '{{name}}: {{value}}',
  'tryView.solution.none': '{{name}}: no solution, the question declares no correct answer for it.',
  'tryView.solution.empty': 'This question has nothing to answer, so there is no solution.',
  'tryView.left_one': '{{count}} attempt left.',
  'tryView.left_other': '{{count}} attempts left.',

  'tryView.props.title': 'Preview settings',
  'tryView.props.hint': 'A change starts the preview again.',
  'tryView.props.attempts': 'Attempts',
  'tryView.props.attemptsAny': 'As many as wanted',
  'tryView.props.attemptsAdaptive':
    'This question repeats itself: the number of attempts does not apply.',
  'tryView.props.showFeedback': 'Show feedback after the last attempt',
  'tryView.props.allowReview': 'The student may look back',
  'tryView.props.showSolution': 'The student may see the solution',
  'tryView.props.validate': 'Refuse an answer that is not valid',
  'tryView.props.outside': 'Values from outside',
  'tryView.props.supports': 'Student needs',
  'tryView.props.supportsMore': 'Choose need by need',
  'tryView.props.supportsHint':
    'What the question offers for these supports stands below the question. The score does not change.',
  'tryView.sentence.supports': 'The student asks for: {{list}}.',
  'tryView.supports.title': 'What this student gets',
  'tryView.supports.hint':
    'This player does not switch supports on by itself. This is what the question offers for them, block by block.',
  'tryView.props.outsideHint': 'A test or a delivery system gives these. Empty means no value.',
  'tryView.props.outsideNone': 'This question reads no values from outside.',
  'tryView.props.context.candidateIdentifier': 'Student',
  'tryView.props.context.testIdentifier': 'Test',
  'tryView.props.context.environmentIdentifier': 'Environment',
  'tryView.props.defaults': 'Back to the usual settings',
  'tryView.props.more': 'More settings',

  'tryView.happened.title': 'What happened',
  'tryView.happened.started': 'The preview started.',
  'tryView.happened.nothingYet': 'Answer the question and choose Submit.',
  // A block with Show as that does not name students (info§5.120.2).
  'tryView.happened.notShown':
    'Not shown, because it is for {{views}} and this preview is a student: {{what}}',
  'tryView.happened.notShownNobody':
    'Not shown, because its “Shown to” names no one, so no player shows it: {{what}}',
  'tryView.happened.blockNoText': 'a block without text',
  'tryView.happened.view.author': 'authors',
  'tryView.happened.view.candidate': 'students',
  'tryView.happened.view.proctor': 'proctors',
  'tryView.happened.view.scorer': 'scorers',
  'tryView.happened.view.testConstructor': 'test constructors',
  'tryView.happened.view.tutor': 'tutors',
  'tryView.happened.attempt': 'Attempt {{n}}',
  'tryView.happened.notCounted': 'This did not count as an attempt.',
  'tryView.happened.time_one':
    'This attempt took {{count}} second; the question has had {{total}} in all.',
  'tryView.happened.time_other':
    'This attempt took {{count}} seconds; the question has had {{total}} in all.',
  'tryView.happened.notCompared':
    'The score of this player is not compared here: the question draws its values, and this player drew its own.',
  'tryView.happened.answered': 'Answered: {{list}}.',
  'tryView.happened.answeredNothing': 'Nothing was answered.',
  'tryView.happened.pressed': '{{button}} pressed',
  'tryView.happened.score': 'Score: {{score}}.',
  // What the editor could not read in a typed answer (info§5.48.1, info§5.48.2).
  'tryView.happened.typed.notANumber':
    '“{{text}}” is not a number, so this answer counts as empty.',
  'tryView.happened.typed.notANumberInBase':
    '“{{text}}” is not a number in base {{base}}, so this answer counts as empty.',
  'tryView.happened.typed.badBase':
    'This field asks for number base {{base}}, and a base is 2 to 36. The answer was read as a decimal number.',
  'tryView.happened.typed.baseIgnored':
    'This field sets a number base, but a number with decimals is always read in base 10.',
  'tryView.happened.typed.unreadable':
    'This field cannot turn typed text into its kind of answer, so this answer counts as empty.',
  'tryView.happened.typed.notKept':
    'The typed text was not kept as text: this field has no place for it that takes one text.',
  'tryView.happened.typed.undeclared':
    'This field has nowhere to keep its answer, so what was typed is lost.',
  'tryView.happened.fb.shown': '“{{name}}” shows.',
  'tryView.happened.fb.shownByHide':
    '“{{name}}” shows: it hides only when it is chosen, and it was not.',
  'tryView.happened.fb.null': '“{{name}}” does not show: no rule chose any feedback.',
  'tryView.happened.fb.other': '“{{name}}” does not show: the rules chose other feedback.',
  'tryView.happened.fb.hide':
    '“{{name}}” does not show: it was chosen, and it is set to hide when chosen.',
  'tryView.happened.fb.shown.qti': '“{{name}}” shows: {{outcome}} is {{value}}.',
  'tryView.happened.fb.shownByHide.qti':
    '“{{name}}” shows: it hides when {{outcome}} holds it, and {{outcome}} is {{value}}.',
  'tryView.happened.fb.null.qti': '“{{name}}” does not show: nothing gave {{outcome}} a value.',
  'tryView.happened.fb.other.qti': '“{{name}}” does not show: {{outcome}} is {{value}}.',
  'tryView.happened.fb.hide.qti':
    '“{{name}}” does not show: {{outcome}} holds it, and then it hides.',
  'tryView.happened.fb.modalOff':
    '“{{name}}” does not show: feedback is off after the last attempt in this preview.',
  'tryView.happened.fb.off':
    'Feedback is off after the last attempt, so the values from the start of the attempt decide.',
  'tryView.happened.playerShows': 'This player shows it; players can differ.',
  'tryView.happened.playerHides': 'This player does not show it; players can differ.',
  'tryView.happened.differ':
    'Players can differ: this player gives the score {{player}}, the editor {{engine}}.',
  'tryView.happened.emptyScoreZero':
    'With no answer the score is empty here; other players may give 0.',
  'tryView.happened.emptyScoreOther':
    'The score is empty here; this player gives {{player}}. Players can differ.',
  'tryView.happened.playerFailed': 'The player stopped: {{error}}. The score of the editor stands.',
  'tryView.happened.differDone':
    'Players can differ: this player calls the question {{player}}, the editor {{engine}}. That decides whether the preview goes on.',
  'tryView.happened.done': 'done',
  'tryView.happened.notDone': 'not done',
  'tryView.happened.noValue': 'no value',
  'tryView.happened.details': 'Details',
  'tryView.happened.values': 'Values after this attempt',
  'tryView.happened.value': 'Value',
  'tryView.happened.editor': 'The editor',
  'tryView.happened.player': 'This player',
  'tryView.happened.rules': 'Rules that ran',
  'tryView.happened.noRules': 'No rule ran.',
  'tryView.happened.branch.if': 'the condition held',
  'tryView.happened.branch.else-if': 'a later condition held',
  'tryView.happened.branch.else': 'no condition held: the rest was taken',
  'tryView.happened.branch.none': 'no condition held',
  'tryView.happened.assigned': '{{variable}} became {{value}}',
} as const;

/**
 * What the engine reports (`preview.*`, `response.*`), registered as i18n keys under its own codes
 * (ADR 0052, decision 7): `{x}` becomes `{{x}}`, so a translation needs no change in the engine.
 */
export const TRY_ENGINE_TEXTS: Record<string, string> = Object.fromEntries(
  Object.entries({ ...rp.previewMessagesEn, ...rp.responseMessagesEn }).map(([key, text]) => [
    key,
    text.replaceAll(/\{(\w+)\}/g, '{{$1}}'),
  ]),
);

/** The text of a message of the engine, by its code. */
export const engineText = (code: string, params: Record<string, string | number> = {}): string =>
  editorT(code, params);

type Plain<K> = K extends `${infer B}_one` | `${infer B}_other` ? B : K;

export type TryTextKey = Plain<
  keyof typeof TRY_VIEW_TEXTS extends `tryView.${infer K}` ? K : never
>;

/** A text of Try it. */
export const pt = (key: TryTextKey, params?: Record<string, string | number>): string =>
  editorT(`tryView.${key}`, params);

/** The words of the player's choices, places and keys in the language of the editor. */
export const accessWords = (): AccessWords =>
  Object.fromEntries(
    Object.keys(DEFAULT_ACCESS_WORDS).map((key) => [
      key,
      pt(`access.${key}` as Parameters<typeof pt>[0]),
    ]),
  ) as unknown as AccessWords;
