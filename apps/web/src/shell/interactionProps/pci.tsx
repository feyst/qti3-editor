import {
  addModule,
  convertFallbackConfiguration,
  fallbackConversion,
  fileStatus,
  mainModuleIndex,
  moduleFiles,
  moduleNameFor,
  modulePathOf,
  packageContext,
  setMainModule,
  markupSource,
  PCI_BASE_TYPES,
  pciInfo,
  removeModule,
  resolveFallbackConflict,
  setMarkup,
  setModule,
  setModuleField,
  setModulesAttribute,
  setSetting,
  setVariable,
  settingsOf,
  type FileStatus,
} from '@qti3-editor/editor';
import { cp, type XmlElement } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { AddButton, DeleteButton, List, ListRow } from '../panel/lists';
import { Row, TextRow } from '../propsParts';
import { ScoringChoice } from './ScoringChoice';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const el = (n: XmlElement['children'][number]): n is XmlElement => n.kind === 'element';

const statusText = (s: FileStatus) => editorT(`editor.ix.pci.status.${s}`);

/** Item-level declarations the PCI can pass on: template and context variables (PCI-01, PCI-02). */
function declaredIds(ctx: InteractionPropsContext): { template: string[]; context: string[] } {
  const root = ctx.sel.editor.currentItem().root;
  const ids = (name: string) =>
    root.children
      .filter(el)
      .filter((c) => c.name === name)
      .map((c) => c.attributes['identifier'] ?? '');
  return { template: ids('qti-template-declaration'), context: ids('qti-context-declaration') };
}

function ConvertDialog({
  value,
  onDone,
  onClose,
}: {
  value: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const { env } = useShell();
  const buttons: DialogButton[] = [
    {
      id: 'convert',
      label: editorT('page.props.pci.convertDo'),
      role: 'default',
      onPress: onDone,
    },
    { id: 'cancel', label: editorT('page.props.pci.convertCancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT('page.props.pci.convertTitle')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="pci-fallback"
    >
      <p>{editorT('page.props.pci.convertWhat', { value })}</p>
      <p>{editorT('page.props.pci.convertAfter', { value })}</p>
      <p>{editorT('page.props.pci.convertNote')}</p>
    </ShellDialog>
  );
}

/** The module of the question: another file of the package or from the computer, or none. */
function ModuleFileRow({ ctx }: { ctx: InteractionPropsContext }) {
  const { controller } = useShell();
  const docId = useShellState((s) => s.activeId);
  const picker = useRef<HTMLInputElement>(null);
  const { xml, apply } = ctx;
  const index = mainModuleIndex(xml);
  const written = pciInfo(xml).modules[index]?.primary ?? '';
  const { files, itemPath } = packageContext();
  const scripts = moduleFiles();
  const resolved =
    written === ''
      ? undefined
      : cp.resolveModulePath(itemPath ?? '', written, (p) => files?.includes(p) ?? false)?.path;
  // What the file says stays selectable when the package has no such file (or it is elsewhere).
  const current = resolved !== undefined && scripts.includes(resolved) ? resolved : written;
  const change = (id: string, path: string) => {
    apply({
      xml: setMainModule(xml, id, path),
      step: true,
      announce: editorT('page.props.pci.moduleFileChanged', { name: id }),
    });
  };
  const remove = removeModule(xml, index);
  const choose = async (file: File | undefined) => {
    if (!file || !docId || !/\.js$/i.test(file.name)) return;
    const name = moduleNameFor(file.name);
    const href = await controller.addMedia(docId, new File([file], `${name}.js`), 'modules');
    change(name, modulePathOf(href));
  };
  return (
    <>
      <Row id="pci.moduleFile" label={editorT('page.props.pci.moduleFile')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={current}
            onChange={(e) => {
              const path = e.target.value;
              if (path !== '') {
                change(moduleNameFor(path), modulePathOf(cp.relativeReference('', path)));
              } else if (remove) {
                apply({
                  xml: remove,
                  step: true,
                  announce: editorT('page.props.pci.moduleFileRemoved'),
                });
              }
            }}
          >
            <option value="" disabled={index >= 0 && remove === null}>
              {editorT('page.props.pci.moduleFileNone')}
            </option>
            {current !== '' && !scripts.includes(current) ? (
              <option value={current}>{current}</option>
            ) : null}
            {scripts.map((path) => (
              <option key={path} value={path}>
                {path}
              </option>
            ))}
          </select>
        )}
      </Row>
      <p>
        <button
          type="button"
          className="qe-btn"
          data-control-id="pci.moduleFile"
          onClick={() => picker.current?.click()}
        >
          {editorT('page.props.pci.moduleFileChoose')}
        </button>
        <input
          ref={picker}
          type="file"
          accept=".js,text/javascript"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-ix="pci-module-upload"
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </p>
    </>
  );
}

/** Properties of the custom question (overige.md 2.6). */
export function PciProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, state, key, apply } = ctx;
  const info = pciInfo(xml);
  const settings = settingsOf(xml);
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [markupBad, setMarkupBad] = useState(false);
  const declared = declaredIds(ctx);
  const conversion = fallbackConversion(xml);
  const newQuestion = state['was'] === undefined;
  const baseType = str(state['baseType']) || 'string';
  const cardinality = str(state['cardinality']) || 'single';
  const set = (next: XmlElement | null, extra: { announce?: string; focus?: string } = {}) => {
    if (next) apply({ xml: next, step: true, ...extra });
  };
  const attrOf = (name: string) => xml.attributes[name] ?? '';
  const setAttr = (name: string, value: string) => {
    const attributes = { ...xml.attributes };
    if (value === '') Reflect.deleteProperty(attributes, name);
    else attributes[name] = value;
    apply({ xml: { ...xml, attributes } });
  };

  return (
    <>
      <Slot id="answer">
        <TextRow
          id="pci.type"
          label={editorT('page.props.pci.type')}
          value={info.type}
          hint={editorT('page.props.pci.typeHelp')}
          onChange={(v) => {
            setAttr('custom-interaction-type-identifier', v);
          }}
        />
        <Row id="pci.module" label={editorT('page.props.pci.module')}>
          {(f) => (
            <input
              {...f}
              type="text"
              className="qe-input"
              spellCheck={false}
              placeholder={editorT('page.props.pci.moduleNone')}
              value={info.module}
              onChange={(e) => {
                const v = e.target.value.trim();
                if (v === '' && info.modules.length === 0) return; // PCI-03: not both empty
                apply({ xml: setModule(xml, v) });
              }}
            />
          )}
        </Row>
        <ModuleFileRow ctx={ctx} />
        {settings.length === 0 ? (
          <p className="qe-hint">{editorT('page.props.pci.settingsNone')}</p>
        ) : (
          settings.map((s) => (
            <Row
              key={s.name}
              id="pci.settingValue"
              label={editorT('page.props.pci.settingValueOf', { name: s.name })}
            >
              {(f) => (
                <input
                  {...f}
                  type="text"
                  className="qe-input"
                  value={s.value}
                  onChange={(e) => {
                    apply({ xml: setSetting(xml, s.name, e.target.value) });
                  }}
                />
              )}
            </Row>
          ))
        )}
      </Slot>
      <Slot id="correct">
        <p className="qe-hint">
          {key.length > 0
            ? editorT('page.props.pci.correctKept', { values: key.join(', ') })
            : editorT('page.props.pci.correctNone')}
        </p>
        <ScoringChoice ctx={ctx} />
        <p className="qe-hint">{editorT('page.props.pci.scoringLater')}</p>
      </Slot>
      <Slot id="look">
        <TextRow
          id="pci.classes"
          label={editorT('page.props.pci.classes')}
          value={info.classes}
          hint={editorT('page.props.pci.classesHelp')}
          onChange={(v) => {
            setAttr('class', v.trim());
          }}
        />
        <p className="qe-hint">{editorT('page.props.pci.sheets', { count: info.sheets })}</p>
      </Slot>
      <Slot id="more">
        {info.fallbackConfiguration !== '' ? (
          <div role="note" className="qe-hint qe-pci-warn">
            <p>
              {conversion.ok
                ? editorT('page.props.pci.fallbackWarn')
                : editorT('page.props.pci.fallbackConflict')}
            </p>
            {conversion.ok ? (
              <button
                type="button"
                className="qe-button"
                data-control-id="pci.fallbackConvert"
                onClick={() => {
                  setAsking(true);
                }}
              >
                {editorT('page.props.pci.fallbackConvert')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="qe-button"
                  data-control-id="pci.fallbackConvert"
                  onClick={() => {
                    set(resolveFallbackConflict(xml, 'secondary'));
                  }}
                >
                  {editorT('page.props.pci.keepSecondary')}
                </button>
                <button
                  type="button"
                  className="qe-button"
                  data-control-id="pci.fallbackConvert"
                  onClick={() => {
                    set(resolveFallbackConflict(xml, 'fallback'));
                  }}
                >
                  {editorT('page.props.pci.keepFallback')}
                </button>
              </>
            )}
          </div>
        ) : null}
        {asking && conversion.ok ? (
          <ConvertDialog
            value={conversion.value}
            onClose={() => {
              setAsking(false);
            }}
            onDone={() => {
              setAsking(false);
              const next = convertFallbackConfiguration(xml);
              if (next)
                apply({
                  xml: next,
                  step: true,
                  announce: editorT('page.props.pci.converted'),
                });
              window.requestAnimationFrame(() => {
                document
                  .querySelector<HTMLElement>('[data-control-id="pci.secondaryConfig"]')
                  ?.focus();
              });
            }}
          />
        ) : null}
        <TextRow
          id="pci.primaryConfig"
          label={editorT('page.props.pci.primaryConfig')}
          value={info.primaryConfiguration}
          hint={info.hasModules ? '' : editorT('page.props.pci.needsModuleList')}
          onChange={(v) => {
            apply({ xml: setModulesAttribute(xml, 'primary-configuration', v) });
          }}
        />
        <TextRow
          id="pci.secondaryConfig"
          label={editorT('page.props.pci.secondaryConfig')}
          value={info.secondaryConfiguration}
          onChange={(v) => {
            apply({ xml: setModulesAttribute(xml, 'secondary-configuration', v) });
          }}
        />
        <h4 className="qe-subheading">{editorT('page.props.pci.moduleList')}</h4>
        <List label={editorT('page.props.pci.moduleList')}>
          {info.modules.map((m, n) => {
            const field = (label: string) =>
              editorT('page.props.pci.moduleOf', { n: n + 1, field: label });
            const status = (path: string) => (path === '' ? null : fileStatus(path));
            return (
              <ListRow key={n} className="qe-pci-module-form">
                <Row id="pci.moduleId" label={field(editorT('page.props.pci.moduleId'))}>
                  {(f) => (
                    <input
                      {...f}
                      type="text"
                      className="qe-input"
                      spellCheck={false}
                      value={m.id}
                      onChange={(e) => {
                        set(setModuleField(xml, n, 'id', e.target.value));
                      }}
                    />
                  )}
                </Row>
                <Row id="pci.modulePrimary" label={field(editorT('page.props.pci.modulePrimary'))}>
                  {(f) => (
                    <input
                      {...f}
                      type="text"
                      className="qe-input"
                      spellCheck={false}
                      value={m.primary}
                      onChange={(e) => {
                        set(setModuleField(xml, n, 'primary-path', e.target.value));
                      }}
                    />
                  )}
                </Row>
                <p className="qe-hint" data-status={status(m.primary) ?? ''}>
                  {status(m.primary) ? statusText(status(m.primary) as FileStatus) : ''}
                </p>
                <Row
                  id="pci.moduleFallback"
                  label={field(editorT('page.props.pci.moduleFallback'))}
                >
                  {(f) => (
                    <input
                      {...f}
                      type="text"
                      className="qe-input"
                      spellCheck={false}
                      value={m.fallback}
                      onChange={(e) => {
                        set(setModuleField(xml, n, 'fallback-path', e.target.value));
                      }}
                    />
                  )}
                </Row>
                <DeleteButton
                  name={editorT('props.list.delete.module', { n: n + 1 })}
                  label={editorT('props.list.delete.module', { n: n + 1 })}
                  deleted={editorT('props.list.deleted.module', { n: n + 1 })}
                  controlId="pci.moduleRemove"
                  className="qe-button"
                  disabled={removeModule(xml, n) === null}
                  onDelete={() => {
                    set(removeModule(xml, n));
                  }}
                />
              </ListRow>
            );
          })}
          <AddButton
            label={editorT('props.list.add.module')}
            added={editorT('props.list.added.module')}
            controlId="pci.moduleAdd"
            className="qe-button"
            onAdd={() => {
              set(addModule(xml).xml);
              return true;
            }}
          />
        </List>
        <p className="qe-hint">{editorT('page.props.pci.moduleHelp')}</p>
      </Slot>
      <Slot id="more">
        <Row
          id="pci.markup"
          label={editorT('page.props.pci.markup')}
          extra={{
            hint: editorT('page.props.pci.markupHelp'),
            ...(markupBad ? { error: editorT('page.props.pci.markupBad') } : {}),
          }}
        >
          {(f) => (
            <textarea
              {...f}
              className="qe-input qe-pci-markup-source"
              rows={6}
              spellCheck={false}
              value={draft ?? markupSource(xml)}
              onChange={(e) => {
                setDraft(e.target.value);
                const next = setMarkup(xml, e.target.value);
                setMarkupBad(next === null);
                if (next) apply({ xml: next });
              }}
              onBlur={() => {
                setDraft(null);
                setMarkupBad(false);
              }}
            />
          )}
        </Row>
        <h4 className="qe-subheading">{editorT('page.props.pci.templateVariables')}</h4>
        {declared.template.length === 0 && info.templateVariables.length === 0 ? (
          <p className="qe-hint">{editorT('page.props.pci.templateNone')}</p>
        ) : null}
        {[...new Set([...declared.template, ...info.templateVariables])].map((name) => (
          <Row
            key={name}
            id="pci.templateVariable"
            label={editorT('page.props.pci.templateVariable', { name })}
            {...(declared.template.includes(name)
              ? {}
              : { extra: { error: editorT('page.props.pci.unknownVariable', { name }) } })}
          >
            {(f) => (
              <input
                {...f}
                type="checkbox"
                className="qe-checkbox"
                checked={info.templateVariables.includes(name)}
                onChange={(e) => {
                  set(
                    setVariable(
                      xml,
                      'qti-template-variable',
                      'template-identifier',
                      name,
                      e.target.checked,
                    ),
                  );
                }}
              />
            )}
          </Row>
        ))}
        <h4 className="qe-subheading">{editorT('page.props.pci.contextVariables')}</h4>
        {[...new Set(['QTI_CONTEXT', ...declared.context, ...info.contextVariables])].map(
          (name) => (
            <Row
              key={name}
              id="pci.contextVariable"
              label={editorT('page.props.pci.contextVariable', { name })}
              {...(name === 'QTI_CONTEXT' || declared.context.includes(name)
                ? {}
                : { extra: { error: editorT('page.props.pci.unknownVariable', { name }) } })}
            >
              {(f) => (
                <input
                  {...f}
                  type="checkbox"
                  className="qe-checkbox"
                  checked={info.contextVariables.includes(name)}
                  onChange={(e) => {
                    set(
                      setVariable(
                        xml,
                        'qti-context-variable',
                        'identifier',
                        name,
                        e.target.checked,
                      ),
                    );
                  }}
                />
              )}
            </Row>
          ),
        )}
        <p className="qe-hint">
          {editorT('page.props.pci.catalog', {
            count: xml.children.filter(el).filter((c) => c.name === 'qti-catalog-info').length,
          })}
        </p>
        {newQuestion ? (
          <>
            <Row id="pci.baseType" label={editorT('page.props.pci.handsBack')}>
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={baseType}
                  onChange={(e) => {
                    apply({ state: { baseType: e.target.value }, step: true });
                  }}
                >
                  {PCI_BASE_TYPES.map((b) => (
                    <option key={b} value={b}>
                      {editorT(`editor.ix.pci.base.${b}`)}
                    </option>
                  ))}
                </select>
              )}
            </Row>
            <Row id="pci.cardinality" label={editorT('page.props.pci.howMany')}>
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={cardinality}
                  onChange={(e) => {
                    apply({ state: { cardinality: e.target.value }, step: true });
                  }}
                >
                  {['single', 'multiple', 'ordered', 'record'].map((c) => (
                    <option key={c} value={c}>
                      {editorT(`page.props.pci.cardinality.${c}`)}
                    </option>
                  ))}
                </select>
              )}
            </Row>
            <p className="qe-hint">{editorT('page.props.pci.answerChosen')}</p>
          </>
        ) : (
          <p className="qe-hint">{editorT('page.props.pci.answerFixed')}</p>
        )}
        <AnswerName value={attrOf('response-identifier')} />
      </Slot>
    </>
  );
}

/** Custom question (PCI) in the fixed sections; its modules are More. */
export const pciSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(PciProperties, { ctx }, ['answer', 'correct', 'look', 'more']);
