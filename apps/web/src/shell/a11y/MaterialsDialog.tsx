import {
  CALCULATOR_KINDS,
  PROTRACTOR_UNITS,
  RULE_UNITS,
  defaultCalculator,
  defaultDescription,
  defaultProtractor,
  defaultRule,
  emptyFile,
  materialProblem,
  mimeTypeOfPath,
  readMaterials,
  writeMaterials,
  type CalculatorData,
  type DigitalData,
  type LinearValue,
  type MaterialProblem,
  type MaterialsData,
  type ProtractorData,
  type RuleData,
  type System,
} from '@qti3-editor/editor';
import type { ItemDocument } from '@qti3-editor/qti-model';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { materialNames } from './MaterialsLine';
import './a11y.css';

const unitName = (unit: string): string => editorT(`a11y.materials.unit.${unit}`);

function Field({
  id,
  label,
  hint,
  value,
  onChange,
  type = 'text',
  narrow,
}: {
  id: ControlId;
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  type?: 'text';
  narrow?: boolean;
}) {
  return (
    <label className="qe-field" style={narrow ? { maxWidth: '10rem' } : undefined}>
      <span className="qe-field-label">{label}</span>
      <input
        type={type}
        className="qe-input"
        data-control-id={id}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      />
      {hint ? <span className="qe-a11y-hint">{hint}</span> : null}
    </label>
  );
}

function Select({
  id,
  label,
  value,
  options,
  onChange,
  hideLabel,
}: {
  id: ControlId;
  label: string;
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  onChange: (v: string) => void;
  hideLabel?: boolean;
}) {
  return (
    <label className="qe-field">
      <span className={hideLabel ? 'qe-sr' : 'qe-field-label'}>{label}</span>
      <select
        className="qe-input"
        data-control-id={id}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
      >
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

/** A number and a unit (an increment of a ruler or protractor). `optional` adds "none". */
function Increment({
  label,
  value,
  units,
  valueId,
  unitId,
  optional,
  onChange,
}: {
  label: string;
  value: LinearValue | null;
  units: readonly string[];
  valueId: ControlId;
  unitId: ControlId;
  optional?: boolean;
  onChange: (v: LinearValue | null) => void;
}) {
  const unit = value?.unit ?? units[0] ?? '';
  return (
    <fieldset className="qe-a11y-group">
      <legend>{label}</legend>
      {optional ? (
        <label className="qe-a11y-check">
          <input
            type="checkbox"
            className="qe-checkbox"
            checked={value !== null}
            aria-label={`${label}: ${editorT('a11y.materials.noMinor')}`}
            onChange={(e) => {
              onChange(e.target.checked ? { value: '1', unit } : null);
            }}
          />
          <span>{value === null ? editorT('a11y.materials.noMinor') : ''}</span>
        </label>
      ) : null}
      {value !== null ? (
        <div className="qe-a11y-pair">
          <Field
            id={valueId}
            label={editorT('a11y.materials.value')}
            value={value.value}
            onChange={(v) => {
              onChange({ ...value, value: v });
            }}
          />
          <Select
            id={unitId}
            label={editorT('a11y.materials.unit')}
            value={unit}
            options={units.map((u) => [u, unitName(u)] as const)}
            onChange={(u) => {
              onChange({ ...value, unit: u });
            }}
          />
        </div>
      ) : null}
    </fieldset>
  );
}

const systemDefaults = {
  rule: {
    si: { major: { value: '1', unit: 'Centimeter' }, minor: { value: '1', unit: 'Millimeter' } },
    us: { major: { value: '1', unit: 'Inch' }, minor: { value: '0.5', unit: 'Inch' } },
  },
  protractor: {
    si: { major: { value: '0.1', unit: 'Radian' }, minor: null },
    us: { major: { value: '10', unit: 'Degree' }, minor: { value: '1', unit: 'Degree' } },
  },
} as const;

type Problem = { where: string; reason: MaterialProblem } | null;

/** The dialog with every companion material of the item (ADR 0043; `info` 5.33). */
export function MaterialsDialog({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const { env, controller } = useShell();
  const [m, setM] = useState<MaterialsData>(() =>
    readMaterials(controller.page.currentItem(doc.id) as ItemDocument),
  );
  const [problem, setProblem] = useState<Problem>(null);
  const set = (change: (d: MaterialsData) => MaterialsData) => {
    setM((d) => change(d));
    setProblem(null);
  };
  const swap = <T,>(list: T[], i: number, next: T): T[] => list.map((x, k) => (k === i ? next : x));
  const drop = <T,>(list: T[], i: number): T[] => list.filter((_, k) => k !== i);

  const check = (): Problem => {
    for (const [i, c] of m.calculators.entries()) {
      const r = materialProblem('calculator', c);
      if (r) return { where: `calculator-${String(i)}`, reason: r };
    }
    for (const [i, r] of m.rules.entries()) {
      const p = materialProblem('rule', r);
      if (p) return { where: `rule-${String(i)}`, reason: p };
    }
    for (const [i, r] of m.protractors.entries()) {
      const p = materialProblem('protractor', r);
      if (p) return { where: `protractor-${String(i)}`, reason: p };
    }
    for (const [i, d] of m.digital.entries()) {
      const p = materialProblem('digital', d);
      if (p) return { where: `digital-${String(i)}`, reason: p };
    }
    return null;
  };

  const apply = () => {
    const found = check();
    if (found) {
      setProblem(found);
      return;
    }
    const clean: MaterialsData = { ...m, physical: m.physical.filter((t) => t.trim() !== '') };
    const ok = controller.page.editItem(
      doc.id,
      (item) => writeMaterials(item, clean),
      `materials-${String(Date.now())}`,
    );
    if (!ok) return;
    const names = materialNames(clean);
    controller.announce(
      names.length > 0
        ? editorT('a11y.materials.saved', { list: names.join(', ') })
        : editorT('a11y.materials.savedNone'),
    );
    onClose();
  };

  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: editorT('a11y.materials.apply'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('a11y.materials.cancel'), role: 'cancel' },
  ];

  const removeBtn = (what: string, onClick: () => void) => (
    <button
      type="button"
      className="qe-btn qe-a11y-btn"
      onClick={onClick}
      aria-label={editorT('a11y.materials.removeNamed', { what })}
    >
      {editorT('a11y.materials.remove')}
    </button>
  );
  const here = (where: string) =>
    problem?.where === where ? (
      <p role="alert" className="qe-error">
        {editorT(`a11y.materials.problem.${problem.reason}`)}
      </p>
    ) : null;

  const calc = (c: CalculatorData, i: number) => (
    <fieldset className="qe-a11y-group" key={`calculator-${String(i)}`}>
      <legend>{editorT('a11y.materials.calculator')}</legend>
      <Select
        id="materials.calculator.kind"
        label={editorT('a11y.materials.calculator.kind')}
        value={c.kind}
        options={CALCULATOR_KINDS.map(
          (k) => [k, editorT(`a11y.materials.calculator.${k}`)] as const,
        )}
        onChange={(kind) => {
          set((d) => ({
            ...d,
            calculators: swap(d.calculators, i, { ...c, kind: kind as CalculatorData['kind'] }),
          }));
        }}
      />
      <Field
        id="materials.calculator.description"
        label={editorT('a11y.materials.description')}
        hint={editorT('a11y.materials.descriptionHint', {
          default: defaultDescription('calculator', c.kind),
        })}
        value={c.description}
        onChange={(v) => {
          set((d) => ({ ...d, calculators: swap(d.calculators, i, { ...c, description: v }) }));
        }}
      />
      <label className="qe-a11y-check">
        <input
          type="checkbox"
          className="qe-checkbox"
          checked={c.info !== null}
          onChange={(e) => {
            set((d) => ({
              ...d,
              calculators: swap(d.calculators, i, {
                ...c,
                info: e.target.checked ? emptyFile() : null,
              }),
            }));
          }}
        />
        <span>{editorT('a11y.materials.calculator.fromFile')}</span>
      </label>
      {c.info ? (
        <FileFields
          ids={{
            file: 'materials.calculator.file',
            mimeType: 'materials.calculator.mimeType',
            label: 'materials.calculator.label',
            icon: 'materials.calculator.icon',
          }}
          value={c.info}
          onChange={(info) => {
            set((d) => ({ ...d, calculators: swap(d.calculators, i, { ...c, info }) }));
          }}
        />
      ) : null}
      {here(`calculator-${String(i)}`)}
      {removeBtn(editorT('a11y.materials.calculator'), () => {
        set((d) => ({ ...d, calculators: drop(d.calculators, i) }));
      })}
    </fieldset>
  );

  const rule = (r: RuleData, i: number) => {
    const upd = (next: Partial<RuleData>) => {
      set((d) => ({ ...d, rules: swap(d.rules, i, { ...r, ...next }) }));
    };
    return (
      <fieldset className="qe-a11y-group" key={`rule-${String(i)}`}>
        <legend>{editorT('a11y.materials.rule')}</legend>
        <Select
          id="materials.rule.system"
          label={editorT('a11y.materials.system')}
          value={r.system}
          options={[
            ['si', editorT('a11y.materials.system.si')],
            ['us', editorT('a11y.materials.system.us')],
          ]}
          onChange={(s) => {
            const system = s as System;
            upd({ system, ...systemDefaults.rule[system] });
          }}
        />
        <Field
          id="materials.rule.description"
          label={editorT('a11y.materials.description')}
          hint={editorT('a11y.materials.descriptionHint', { default: defaultDescription('rule') })}
          value={r.description}
          onChange={(v) => {
            upd({ description: v });
          }}
        />
        <Field
          id="materials.rule.length"
          label={editorT('a11y.materials.rule.length')}
          hint={editorT('a11y.materials.rule.lengthHint')}
          value={r.minimumLength}
          narrow
          onChange={(v) => {
            upd({ minimumLength: v });
          }}
        />
        <Increment
          label={editorT('a11y.materials.major')}
          value={r.major}
          units={RULE_UNITS[r.system]}
          valueId="materials.rule.majorValue"
          unitId="materials.rule.majorUnit"
          onChange={(v) => {
            if (v) upd({ major: v });
          }}
        />
        <Increment
          label={editorT('a11y.materials.minor')}
          value={r.minor}
          units={RULE_UNITS[r.system]}
          valueId="materials.rule.minorValue"
          unitId="materials.rule.minorUnit"
          optional
          onChange={(v) => {
            upd({ minor: v });
          }}
        />
        {here(`rule-${String(i)}`)}
        {removeBtn(editorT('a11y.materials.rule'), () => {
          set((d) => ({ ...d, rules: drop(d.rules, i) }));
        })}
      </fieldset>
    );
  };

  const protractor = (p: ProtractorData, i: number) => {
    const upd = (next: Partial<ProtractorData>) => {
      set((d) => ({ ...d, protractors: swap(d.protractors, i, { ...p, ...next }) }));
    };
    return (
      <fieldset className="qe-a11y-group" key={`protractor-${String(i)}`}>
        <legend>{editorT('a11y.materials.protractor')}</legend>
        <Select
          id="materials.protractor.system"
          label={editorT('a11y.materials.system')}
          value={p.system}
          options={[
            ['us', editorT('a11y.materials.protractor.us')],
            ['si', editorT('a11y.materials.protractor.si')],
          ]}
          onChange={(s) => {
            const system = s as System;
            upd({ system, ...systemDefaults.protractor[system] });
          }}
        />
        <Field
          id="materials.protractor.description"
          label={editorT('a11y.materials.description')}
          hint={editorT('a11y.materials.descriptionHint', {
            default: defaultDescription('protractor'),
          })}
          value={p.description}
          onChange={(v) => {
            upd({ description: v });
          }}
        />
        <Increment
          label={editorT('a11y.materials.major')}
          value={p.major}
          units={PROTRACTOR_UNITS[p.system]}
          valueId="materials.protractor.majorValue"
          unitId="materials.protractor.majorUnit"
          onChange={(v) => {
            if (v) upd({ major: v });
          }}
        />
        <Increment
          label={editorT('a11y.materials.minor')}
          value={p.minor}
          units={PROTRACTOR_UNITS[p.system]}
          valueId="materials.protractor.minorValue"
          unitId="materials.protractor.minorUnit"
          optional
          onChange={(v) => {
            upd({ minor: v });
          }}
        />
        {here(`protractor-${String(i)}`)}
        {removeBtn(editorT('a11y.materials.protractor'), () => {
          set((d) => ({ ...d, protractors: drop(d.protractors, i) }));
        })}
      </fieldset>
    );
  };

  const digital = (f: DigitalData, i: number) => (
    <fieldset className="qe-a11y-group" key={`digital-${String(i)}`}>
      <legend>{editorT('a11y.materials.digital')}</legend>
      <FileFields
        ids={{
          file: 'materials.digital.file',
          mimeType: 'materials.digital.mimeType',
          label: 'materials.digital.label',
          icon: 'materials.digital.icon',
        }}
        value={f}
        onChange={(next) => {
          set((d) => ({ ...d, digital: swap(d.digital, i, { ...f, ...next }) }));
        }}
      />
      {here(`digital-${String(i)}`)}
      {removeBtn(editorT('a11y.materials.digital'), () => {
        set((d) => ({ ...d, digital: drop(d.digital, i) }));
      })}
    </fieldset>
  );

  return (
    <ShellDialog
      isOpen
      title={editorT('a11y.materials.title')}
      os={env.os}
      buttons={buttons}
      onClose={onClose}
      dialogId="materials"
    >
      <div className="qe-a11y-stack">
        <p className="qe-a11y-hint">{editorT('a11y.materials.intro')}</p>
        {m.calculators.map(calc)}
        {m.rules.map(rule)}
        {m.protractors.map(protractor)}
        {m.digital.map(digital)}
        <div className="qe-a11y-line" role="group" aria-label={editorT('a11y.materials.add')}>
          <button
            type="button"
            className="qe-btn"
            data-autofocus
            onClick={() => {
              set((d) => ({ ...d, calculators: [...d.calculators, defaultCalculator()] }));
            }}
          >
            {editorT('a11y.materials.addCalculator')}
          </button>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              set((d) => ({ ...d, rules: [...d.rules, defaultRule()] }));
            }}
          >
            {editorT('a11y.materials.addRule')}
          </button>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              set((d) => ({ ...d, protractors: [...d.protractors, defaultProtractor()] }));
            }}
          >
            {editorT('a11y.materials.addProtractor')}
          </button>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              set((d) => ({ ...d, digital: [...d.digital, { ...emptyFile() }] }));
            }}
          >
            {editorT('a11y.materials.addDigital')}
          </button>
        </div>
        <label className="qe-field">
          <span className="qe-field-label">{editorT('a11y.materials.physical')}</span>
          <textarea
            className="qe-input"
            rows={2}
            data-control-id="materials.physical.text"
            aria-describedby="qe-materials-physical-hint"
            value={m.physical.join('\n')}
            onChange={(e) => {
              set((d) => ({ ...d, physical: e.target.value.split('\n') }));
            }}
          />
          <span id="qe-materials-physical-hint" className="qe-a11y-hint">
            {editorT('a11y.materials.physicalHint')}
          </span>
        </label>
      </div>
    </ShellDialog>
  );
}

interface FileValue {
  href: string;
  mimeType: string;
  label: string;
  icon: string;
}

function FileFields<T extends FileValue>({
  ids,
  value,
  onChange,
}: {
  ids: { file: ControlId; mimeType: ControlId; label: ControlId; icon: ControlId };
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <>
      <Field
        id={ids.file}
        label={editorT('a11y.materials.file')}
        value={value.href}
        onChange={(href) => {
          onChange({ ...value, href, mimeType: mimeTypeOfPath(href) || value.mimeType });
        }}
      />
      <Field
        id={ids.mimeType}
        label={editorT('a11y.materials.fileType')}
        value={value.mimeType}
        onChange={(mimeType) => {
          onChange({ ...value, mimeType });
        }}
      />
      <Field
        id={ids.label}
        label={editorT('a11y.materials.fileLabel')}
        value={value.label}
        onChange={(label) => {
          onChange({ ...value, label });
        }}
      />
      <Field
        id={ids.icon}
        label={editorT('a11y.materials.fileIcon')}
        value={value.icon}
        onChange={(icon) => {
          onChange({ ...value, icon });
        }}
      />
    </>
  );
}
