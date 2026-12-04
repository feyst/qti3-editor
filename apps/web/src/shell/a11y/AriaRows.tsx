import {
  CONTENT_ROLE_ATTRIBUTE,
  GENERAL_ARIA,
  readAria,
  validAriaValue,
  writeAria,
  type AriaAttribute,
  type PageEditor,
} from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import type { Node as PMNode } from '@tiptap/pm/model';
import { useId } from 'react';
import { useShellState } from '../context';
import { qtiName, type ControlId } from '../controls';
import { editorT, type AppTextKey } from '../editorTexts';
import { Row, setAttrs, type Selected } from '../propsParts';

/**
 * The ARIA rows of Properties › Accessibility (ADR 0043, ADR 0008): *Announce changes* (aria-live),
 * *Hide from screen readers* (aria-hidden), *This text is* (data-qti-a11y-content-role) and the general
 * list of the other 42 `aria-*` attributes, one control each. IDREF and IDREFS attributes take their
 * values from a list of the ids in the document, so IDREF-01 cannot arise from here.
 */

const records = (node: PMNode) => ({
  aria: (node.attrs['aria'] as Record<string, string> | undefined) ?? {},
  data: (node.attrs['data'] as Record<string, string> | undefined) ?? {},
});

/** The ids of the elements of the document, except the one at `except`. */
export function documentIds(editor: PageEditor, except: number): string[] {
  const ids: string[] = [];
  editor.view.state.doc.descendants((n, p) => {
    const id = n.attrs['id'] as string | null | undefined;
    if (id && p !== except) ids.push(id);
    return true;
  });
  return ids;
}

/** Writes one ARIA attribute of the selected node (`''` removes it). */
function setAriaOf(sel: Selected, name: string, value: string): void {
  const { aria, data } = records(sel.node);
  setAttrs(sel.editor, sel.pos, { ...writeAria(sel.node.type.name, aria, data, name, value) });
}

const labelOf = (name: string): string => editorT(`page.aria.attr.${name}` as AppTextKey);

/** aria-live, aria-hidden and the content role: rows of the section that holds label, role and describedby. */
export function AriaStateRows({ sel }: { sel: Selected }) {
  const { aria, data } = records(sel.node);
  const live = aria['aria-live'] ?? '';
  const contentRole = data[CONTENT_ROLE_ATTRIBUTE] ?? '';
  return (
    <>
      <Row id="page.ariaLive" label={editorT('page.aria.live')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={live === 'off' ? '' : live}
            onChange={(e) => {
              setAriaOf(sel, 'live', e.target.value);
            }}
          >
            <option value="">{editorT('page.aria.live.off')}</option>
            <option value="polite">{editorT('page.aria.live.polite')}</option>
            <option value="assertive">{editorT('page.aria.live.assertive')}</option>
          </select>
        )}
      </Row>
      <Row id="page.ariaHidden" label={editorT('page.aria.hidden')}>
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={aria['aria-hidden'] === 'true'}
            onChange={(e) => {
              setAriaOf(sel, 'hidden', e.target.checked ? 'true' : '');
            }}
          />
        )}
      </Row>
      <Row id="page.contentRole" label={editorT('page.aria.contentRole')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={contentRole}
            onChange={(e) => {
              const next = Object.fromEntries(
                Object.entries(data).filter(([k]) => k !== CONTENT_ROLE_ATTRIBUTE),
              );
              if (e.target.value !== '') next[CONTENT_ROLE_ATTRIBUTE] = e.target.value;
              setAttrs(sel.editor, sel.pos, { data: next });
            }}
          >
            <option value="">{editorT('page.aria.contentRole.normal')}</option>
            <option value="screen-reader-orientation">
              {editorT('page.aria.contentRole.orientation')}
            </option>
            <option value="long-description">
              {editorT('page.aria.contentRole.longDescription')}
            </option>
            {contentRole !== '' &&
            contentRole !== 'screen-reader-orientation' &&
            contentRole !== 'long-description' ? (
              <option value={contentRole}>{contentRole}</option>
            ) : null}
          </select>
        )}
      </Row>
    </>
  );
}

const controlId = (name: string): ControlId => `page.aria.${name}` as ControlId;

/** A row whose control is a group (checkboxes), so the label names the group instead of one field. */
function GroupRow({
  id,
  label,
  children,
}: {
  id: ControlId;
  label: string;
  children: (labelId: string) => React.ReactNode;
}) {
  const show = useShellState((s) => s.showQtiNames);
  const labelId = useId();
  return (
    <div className="qe-prop">
      <div className="qe-prop-label">
        <span id={labelId}>{label}</span>
        {show ? <code className="qe-qtiname">{qtiName(id)}</code> : null}
      </div>
      <div className="qe-prop-control">{children(labelId)}</div>
    </div>
  );
}

function CheckGroup({
  id,
  labelId,
  items,
  checked,
  onChange,
}: {
  id: ControlId;
  labelId: string;
  items: readonly string[];
  checked: readonly string[];
  onChange: (next: string[]) => void;
}) {
  return (
    <div role="group" aria-labelledby={labelId} data-control-id={id}>
      {items.map((item) => (
        <label key={item} className="qe-page-class">
          <input
            type="checkbox"
            className="qe-checkbox"
            data-value={item}
            checked={checked.includes(item)}
            onChange={(e) => {
              const set = new Set(checked);
              if (e.target.checked) set.add(item);
              else set.delete(item);
              onChange(items.filter((i) => set.has(i)));
            }}
          />
          <span>{item}</span>
        </label>
      ))}
    </div>
  );
}

function AttributeRow({
  sel,
  attribute,
  ids,
}: {
  sel: Selected;
  attribute: AriaAttribute;
  ids: string[];
}) {
  const { aria, data } = records(sel.node);
  const name = attribute.name;
  const id = controlId(name);
  const value = readAria(sel.node.type.name, aria, data, name);
  const set = (next: string) => {
    if (validAriaValue(attribute, next)) setAriaOf(sel, name, next);
  };
  const label = labelOf(name);
  switch (attribute.kind) {
    case 'boolean':
    case 'enum': {
      const options =
        attribute.kind === 'boolean'
          ? [
              ['true', editorT('page.aria.yes')],
              ['false', editorT('page.aria.no')],
            ]
          : (attribute.options ?? []).map((o): [string, string] => [o, o]);
      return (
        <Row id={id} label={label}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={value}
              onChange={(e) => {
                set(e.target.value);
              }}
            >
              <option value="">{editorT('page.aria.notSet')}</option>
              {value !== '' && !options.some(([v]) => v === value) ? (
                <option value={value}>{value}</option>
              ) : null}
              {options.map(([v, text]) => (
                <option key={v} value={v}>
                  {text}
                </option>
              ))}
            </select>
          )}
        </Row>
      );
    }
    case 'tokens':
      return (
        <GroupRow id={id} label={label}>
          {(labelId) => (
            <CheckGroup
              id={id}
              labelId={labelId}
              items={attribute.options ?? []}
              checked={value.split(/\s+/).filter(Boolean)}
              onChange={(next) => {
                set(next.join(' '));
              }}
            />
          )}
        </GroupRow>
      );
    case 'idrefs': {
      const current = value.split(/\s+/).filter(Boolean);
      // Ids that are in the value but not in the document stay listed, so they can be unchecked.
      const items = [...ids, ...current.filter((c) => !ids.includes(c))];
      return (
        <GroupRow id={id} label={label}>
          {(labelId) =>
            items.length === 0 ? (
              <p className="qe-prop-hint" data-control-id={id}>
                {editorT('page.aria.noIds')}
              </p>
            ) : (
              <CheckGroup
                id={id}
                labelId={labelId}
                items={items}
                checked={current}
                onChange={(next) => {
                  set(next.join(' '));
                }}
              />
            )
          }
        </GroupRow>
      );
    }
    case 'idref':
      return (
        <Row id={id} label={label}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={value}
              onChange={(e) => {
                set(e.target.value);
              }}
            >
              <option value="">{editorT('page.aria.notSet')}</option>
              {value !== '' && !ids.includes(value) ? <option value={value}>{value}</option> : null}
              {ids.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          )}
        </Row>
      );
    case 'string':
      return (
        <Row id={id} label={label}>
          {(f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              value={value}
              onChange={(e) => {
                set(e.target.value);
              }}
            />
          )}
        </Row>
      );
    default: {
      const min =
        attribute.kind === 'positive' ? 1 : attribute.kind === 'nonNegative' ? 0 : undefined;
      return (
        <Row id={id} label={label}>
          {(f) => (
            <input
              {...f}
              type="number"
              className="qe-input"
              value={value}
              {...(min !== undefined ? { min } : {})}
              {...(attribute.kind === 'decimal' ? { step: 'any' } : {})}
              onChange={(e) => {
                set(e.target.value);
              }}
            />
          )}
        </Row>
      );
    }
  }
}

/** The general list: every `aria-*` attribute without a row of its own, collapsed by default. */
export function AllAriaAttributes({ sel }: { sel: Selected }) {
  const ids = documentIds(sel.editor, sel.pos);
  const { aria, data } = records(sel.node);
  const type = sel.node.type.name;
  const set = GENERAL_ARIA.filter((a) => readAria(type, aria, data, a.name) !== '').length;
  return (
    <PropertySection title={editorT('page.aria.all.title')} count={set} defaultOpen={false}>
      <p className="qe-prop-hint">{editorT('page.aria.all.hint')}</p>
      {GENERAL_ARIA.map((attribute) => (
        <AttributeRow key={attribute.name} sel={sel} attribute={attribute} ids={ids} />
      ))}
    </PropertySection>
  );
}
