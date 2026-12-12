import { rp, type XmlElement } from '@qti3-editor/qti-model';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { CommitInput } from './CommitInput';
import { s, type Scoring } from './useScoring';

type Mode = 'none' | 'local' | 'other';

/** The local copy of a standard template, relative to the item (ADR 0049 point 4). */
export const localCopyOf = (template: string): string | null => {
  const name = rp.rpTemplateName(template);
  return name === undefined ? null : `rptemplates/${name}.xml`;
};

/** Why an address cannot be written, or null. */
const addressProblem = (text: string): string | null => {
  // An empty field is not written (None is the choice for no location).
  return /\s/.test(text.trim()) ? s('points.location.spaces') : null;
};

/**
 * Points › More › Template file location (ADR 0049 point 4; info§4.6.2
 * `qti-response-processing/@template-location`): None, the local copy `rptemplates/<name>.xml`, or
 * another address. Only for a response processing that uses a template.
 */
export function TemplateLocation({ sc, template }: { sc: Scoring; template: string }) {
  const { controller } = useShell();
  const ids = useId();
  const [open, setOpen] = useState(false);
  const [pickOther, setPickOther] = useState(false);
  const loc = sc.model.templateLocation ?? '';
  const local = localCopyOf(template);
  const mode: Mode = pickOther ? 'other' : !loc ? 'none' : loc === local ? 'local' : 'other';

  const write = (next: string | null, said: string) => {
    const done = sc.edit((item) => {
      const root = { ...item.root, children: [...item.root.children] };
      const at = root.children.findIndex(
        (c) => c.kind === 'element' && c.name === 'qti-response-processing',
      );
      const el = root.children[at] as XmlElement | undefined;
      if (!el) return null;
      root.children[at] = {
        ...el,
        attributes: { ...el.attributes, 'template-location': next ?? undefined },
      };
      return { ...item, root };
    }, 'scoring-template-location');
    if (done) sc.announce(said);
  };

  const files = controller.packageData()?.files.map((f) => f.path) ?? null;
  const missing =
    mode === 'local' && local !== null && files !== null && !files.some((f) => f.endsWith(local));

  return (
    <div className="qe-sc-location" data-scoring-location>
      <button
        type="button"
        className="qe-btn qe-sc-more"
        aria-expanded={open}
        aria-controls={`${ids}-box`}
        data-scoring-more
        onClick={() => {
          setOpen(!open);
          // Opened, the focus goes to the field (ADR 0049 point 4, keyboard path).
          if (!open)
            window.requestAnimationFrame(() => document.getElementById(`${ids}-loc`)?.focus());
        }}
      >
        {s('points.more')}
      </button>
      <div id={`${ids}-box`} hidden={!open}>
        <label className="qe-field">
          <span>{s('points.location')}</span>
          <select
            id={`${ids}-loc`}
            className="qe-input"
            value={mode}
            data-control-id="scoringview.points.templateLocation"
            aria-describedby={`${ids}-help`}
            onChange={(e) => {
              const next = e.target.value as Mode;
              if (next === 'other') {
                setPickOther(true);
                return;
              }
              setPickOther(false);
              if (next === 'none') write(null, s('points.location.saidNone'));
              else if (local) write(local, s('points.location.said', { where: local }));
            }}
          >
            <option value="none">{s('points.location.none')}</option>
            {local ? (
              <option value="local">{s('points.location.local', { where: local })}</option>
            ) : null}
            <option value="other">{s('points.location.other')}</option>
          </select>
        </label>
        <p id={`${ids}-help`} className="qe-sc-help">
          {s('points.location.help')}
        </p>
        {mode === 'other' ? (
          <div className="qe-field">
            <label htmlFor={`${ids}-other`}>{s('points.location.address')}</label>
            <CommitInput
              id={`${ids}-other`}
              className="qe-input"
              spellCheck={false}
              value={loc === local ? '' : loc}
              data-control-id="scoringview.points.templateLocationOther"
              aria-describedby={`${ids}-ohelp`}
              problem={addressProblem}
              onCommit={(text) => {
                setPickOther(false);
                write(text, s('points.location.said', { where: text }));
              }}
            />
          </div>
        ) : null}
        {mode === 'other' ? (
          <p id={`${ids}-ohelp`} className="qe-sc-help">
            {s('points.location.addressHelp')}
          </p>
        ) : null}
        {missing ? (
          <p className="qe-sc-help" role="note" data-scoring-location-missing>
            {s('points.location.missing', { where: local })}
          </p>
        ) : null}
      </div>
    </div>
  );
}
