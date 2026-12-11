import { cp } from '@qti3-editor/qti-model';
import { useId } from 'react';
import { useShellState } from '../../context';
import { derivedOf, type Subject } from './model';
import { interactionWord, lt } from './texts';
import { kindWord } from './words';

interface AutoRow {
  label: string;
  value: string;
  /** The element or attribute behind it, shown with "Show QTI names". */
  qti: string;
}

const yn = (b: boolean | undefined): string => lt(b ? 'auto.yes' : 'auto.no');

function packageRows(pkg: cp.QtiPackage): AutoRow[] {
  const count = { item: 0, test: 0, stimulus: 0, file: 0 };
  for (const r of cp.getResources(pkg.manifest.root)) {
    const t = cp.canonicalResourceType(r.type);
    if (t.startsWith('imsqti_item')) count.item += 1;
    else if (t.startsWith('imsqti_test')) count.test += 1;
    else if (t.startsWith('imsqti_stimulus')) count.stimulus += 1;
    else count.file += 1;
  }
  const parts = (['item', 'test', 'stimulus', 'file'] as const)
    .filter((k) => count[k] > 0)
    .map((k) => lt(`auto.count.${k}`, { count: count[k] }));
  return [
    { label: lt('auto.versionOfQti'), value: '3.0.1', qti: 'imscp:schemaversion' },
    {
      label: lt('auto.contains'),
      value: parts.length > 0 ? parts.join(', ') : lt('auto.count.none'),
      qti: 'imscp:resources',
    },
    {
      label: lt('auto.list'),
      value: lt('auto.listValue'),
      qti: 'imscp:manifest · imscp:organizations (empty)',
    },
  ];
}

function resourceRows(pkg: cp.QtiPackage, subject: Subject): AutoRow[] {
  const root = subject.doc?.root;
  const rows: AutoRow[] = [
    {
      label: lt('auto.identifier'),
      value: root?.attributes['identifier'] ?? subject.resource?.identifier ?? '',
      qti: 'lom:general/identifier/entry',
    },
  ];
  if (subject.kind === 'item' || subject.kind === 'test' || subject.kind === 'stimulus')
    rows.push({
      label: lt('auto.kindOfFile'),
      value: lt(`kindOfFile.${subject.kind}`),
      qti: 'lom:technical/format',
    });
  const md = derivedOf(pkg, subject);
  if (md) {
    rows.push(
      {
        label: lt('auto.kindOfQuestion'),
        value: md.interactionType.map(interactionWord).join(', ') || lt('auto.noQuestion'),
        qti: `qtim:interactionType ${md.interactionType.join(' ')}`,
      },
      {
        label: lt('auto.solution'),
        value: yn(md.solutionAvailable),
        qti: 'qtim:solutionAvailable',
      },
      {
        label: lt('auto.feedback'),
        value: lt(`auto.feedback.${md.feedbackType ?? 'none'}`),
        qti: `qtim:feedbackType ${md.feedbackType ?? ''}`.trim(),
      },
      { label: lt('auto.time'), value: yn(md.timeDependent), qti: 'qtim:timeDependent' },
      { label: lt('auto.template'), value: yn(md.itemTemplate), qti: 'qtim:itemTemplate' },
      { label: lt('auto.composite'), value: yn(md.composite), qti: 'qtim:composite' },
      {
        label: lt('auto.scoring'),
        value:
          md.scoringMode.map((m) => lt(`auto.scoring.${m}`)).join(', ') || lt('auto.scoring.none'),
        qti: `qtim:scoringMode ${md.scoringMode.join(' ')}`.trim(),
      },
      {
        label: lt('auto.madeWith'),
        value: md.toolName
          ? `${md.toolName} ${md.toolVersion ?? ''}`.trim()
          : lt('auto.madeWith.none'),
        qti: 'qtim:toolName · qtim:toolVersion',
      },
    );
  } else if (subject.kind === 'file' && subject.resource?.href !== undefined) {
    const path = cp.resourceFilePaths(pkg.manifest.root, {
      ...subject.resource,
      files: [subject.resource.href],
    })[0];
    const size = path === undefined ? undefined : pkg.files.get(path)?.length;
    if (size !== undefined)
      rows.push({
        label: lt('auto.size'),
        value: lt('auto.bytes', { count: size }),
        qti: 'lom:technical/size',
      });
  }
  return rows;
}

/**
 * *Filled in automatically*: text with a lock, no fields. What the editor derives from the question
 * (`cp.deriveQtiMetadata`) and writes again at every save (`cp.refreshItemMetadata`); the two values
 * a person gives are on the left.
 */
export function AutoColumn({
  pkg,
  subject,
  headingLevel,
}: {
  pkg: cp.QtiPackage;
  subject: Subject;
  headingLevel: 4 | 5;
}) {
  const uid = useId();
  const show = useShellState((s) => s.showQtiNames);
  const rows = subject.kind === 'package' ? packageRows(pkg) : resourceRows(pkg, subject);
  const H = `h${String(headingLevel)}` as 'h4' | 'h5';
  const kind = kindWord(subject.kind);
  const note =
    subject.kind === 'package'
      ? lt('auto.package')
      : subject.doc
        ? lt('auto.document', { kind })
        : lt('auto.file');
  return (
    <div className="qe-label-auto" aria-labelledby={`${uid}-h`} role="group">
      <H id={`${uid}-h`}>
        <svg className="qe-label-lock" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <rect
            x="3"
            y="7"
            width="10"
            height="7"
            rx="1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <path
            d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
        {lt('auto.heading')}
      </H>
      <dl>
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>
              {r.value}
              {show ? <code className="qe-qtiname">{r.qti}</code> : null}
            </dd>
          </div>
        ))}
      </dl>
      <p className="qe-label-muted">{note}</p>
    </div>
  );
}
