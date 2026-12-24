import { cp } from '@qti3-editor/qti-model';
import { KindHeader } from '../panel/PanelSections';
import { createSlots, NamedSectionSet, type NamedSections } from '../panel/NamedSections';
import { useShellState } from '../context';
import { baseName } from './lines';
import { usePackageStore } from './state';
import { pk, type PackageTextKey } from './texts';
import { usePackage, usePackageEdit } from './usePackageEdit';
import { Label } from './label';

type PackageSectionId = 'general' | 'metadata' | 'more';
const SECTIONS: NamedSections<PackageSectionId> = {
  prefix: 'package',
  order: ['general', 'metadata', 'more'],
  title: (id) =>
    pk(id === 'general' ? 'props.general' : id === 'metadata' ? 'props.metadata' : 'props.more'),
};

/**
 * Properties of the packing list (ADR 0051): the file of the line with the focus, who uses it and what
 * it uses; with QTI names also how it stands in the list of the package. Without a line it says so; the package itself is the tab Package (`PackageWhole`).
 */
export function PackageProperties() {
  const loaded = usePackage();
  const row = usePackageStore((s) => (s.list.picked ? s.list.row : null));
  const qn = useShellState((s) => s.showQtiNames);
  const hasPkg = useShellState((s) => s.pkg !== null);
  // Before the first save the packing list shows what goes in; its lines come after (ux P1-2).
  if (!loaded)
    return <p className="qe-to-note">{pk(hasPkg ? 'noPackage' : 'unsavedProperties')}</p>;
  const { index } = loaded;
  const line = row ? index.byPath.get(row) : undefined;
  const names = (paths: readonly string[]): string =>
    paths.length
      ? paths.map((p) => index.byPath.get(p)?.title ?? baseName(p)).join(', ')
      : pk('props.nothing');
  const { put, slots } = createSlots<PackageSectionId>();
  if (!line) return <p className="qe-to-note">{pk('props.none')}</p>;
  put(
    'general',
    <dl className="qe-pkg-dl">
      <dt>{pk('props.name')}</dt>
      <dd>{line.name}</dd>
      <dt>{pk('props.folder')}</dt>
      <dd>{line.folder || pk('topOfPackage')}</dd>
      <dt>{pk('props.kind')}</dt>
      <dd>{pk(`kind.${line.kind}` as PackageTextKey)}</dd>
      <dt>{pk('props.size')}</dt>
      <dd>{pk('props.bytes', { count: line.size })}</dd>
      <dt>{pk('props.usedBy')}</dt>
      <dd>{names(line.users)}</dd>
      <dt>{pk('props.uses')}</dt>
      <dd>{names(line.uses)}</dd>
    </dl>,
  );
  // The names of the packing list: only with "Show QTI names".
  if (qn && line.resource)
    put(
      'more',
      <dl className="qe-pkg-dl">
        <dt>{pk('props.resource')}</dt>
        <dd>{line.resource}</dd>
        <dt>{pk('props.type')}</dt>
        <dd>{line.resourceType}</dd>
      </dl>,
    );
  return (
    <div data-package-properties>
      <KindHeader name={line.title} path={[]} />
      <NamedSectionSet spec={SECTIONS} slots={slots} />
    </div>
  );
}

/**
 * The tab Package: the package as a whole (ADR 0051): what arrived and what is saved, and its
 * Metadata, the label of the manifest (title, description, keywords, status) that the packing
 * list shows as its label. The label is the one of the list: same fields, same undo.
 */
export function PackageWhole() {
  const loaded = usePackage();
  const edit = usePackageEdit();
  const arrival = usePackageStore((s) => s.list.arrival);
  const language = usePackageStore((s) => s.list.labelLanguage['manifest'] ?? null);
  const name = useShellState((s) => s.pkg?.name ?? '');
  const hasPkg = useShellState((s) => s.pkg !== null);
  if (!loaded)
    return <p className="qe-to-note">{pk(hasPkg ? 'noPackage' : 'unsavedProperties')}</p>;
  const { pkg, index } = loaded;
  const { put, slots } = createSlots<PackageSectionId>();
  put(
    'general',
    <dl className="qe-pkg-dl">
      <dt>{pk('props.name')}</dt>
      <dd>{name || pk('untitled')}</dd>
      <dt>{pk('props.arrived')}</dt>
      <dd>QTI {arrival?.version || '3.0.1'}</dd>
      <dt>{pk('props.saved')}</dt>
      <dd>{'QTI 3.0.1'}</dd>
      <dt>{pk('props.lines')}</dt>
      <dd>{index.lines.length}</dd>
    </dl>,
  );
  put(
    'metadata',
    <Label
      pkg={pkg}
      owner="manifest"
      edit={edit}
      language={language}
      onLanguage={(l) => {
        const s = usePackageStore.getState();
        s.patch({ labelLanguage: { ...s.list.labelLanguage, manifest: l } });
      }}
    />,
  );
  const title = Object.values(cp.readLomRecords(pkg, 'manifest')[0]?.fields.title ?? {})[0];
  return (
    <div data-package-whole>
      <KindHeader name={pk('props.title')} path={title || name ? [{ label: title || name }] : []} />
      <NamedSectionSet spec={SECTIONS} slots={slots} />
    </div>
  );
}
