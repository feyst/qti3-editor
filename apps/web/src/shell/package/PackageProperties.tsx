import { PropertySection } from '@qti3-editor/ui';
import { useShellState } from '../context';
import { baseName } from './lines';
import { usePackageStore } from './state';
import { pk, type PackageTextKey } from './texts';
import { usePackage } from './usePackageEdit';

/**
 * Properties of the packing list (ADR 0051): the file of the line with the focus, who uses it and what
 * it uses; with QTI names also how it stands in the list of the package. Without a line: the package.
 */
export function PackageProperties() {
  const loaded = usePackage();
  const row = usePackageStore((s) => s.list.row);
  const arrival = usePackageStore((s) => s.list.arrival);
  const name = useShellState((s) => s.pkg?.name ?? '');
  const qn = useShellState((s) => s.showQtiNames);
  if (!loaded) return <p className="qe-to-note">{pk('noPackage')}</p>;
  const { index } = loaded;
  const line = row ? index.byPath.get(row) : undefined;
  const names = (paths: readonly string[]): string =>
    paths.length
      ? paths.map((p) => index.byPath.get(p)?.title ?? baseName(p)).join(', ')
      : pk('props.nothing');
  if (!line)
    return (
      <div data-package-properties>
        <PropertySection title={name || pk('props.title')}>
          <dl className="qe-pkg-dl">
            <dt>{pk('props.arrived')}</dt>
            <dd>QTI {arrival?.version || '3.0.1'}</dd>
            <dt>{pk('props.saved')}</dt>
            <dd>{'QTI 3.0.1'}</dd>
            <dt>{pk('props.lines')}</dt>
            <dd>{index.lines.length}</dd>
          </dl>
          <p className="qe-to-note">{pk('props.none')}</p>
        </PropertySection>
      </div>
    );
  return (
    <div data-package-properties>
      <PropertySection title={line.title}>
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
          {qn && line.resource ? (
            <>
              <dt>{pk('props.resource')}</dt>
              <dd>{line.resource}</dd>
              <dt>{pk('props.type')}</dt>
              <dd>{line.resourceType}</dd>
            </>
          ) : null}
        </dl>
      </PropertySection>
    </div>
  );
}
