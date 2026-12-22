/**
 * Rules for the HTML-like content of QTI documents (tables, media, language, text direction,
 * patterns) and rubric blocks. The XSD lets all of these through; the information model does not.
 */
import type { XmlElement } from '../../xml/nodes';
import { attr, isQ, kids, num, qDescendants } from '../context';
import { xsdRegexError } from '../xsd-regex';
import { ALL_QTI_DOCS, CONTENT_DOCS, defineRule } from './define';

// ---- TABLE-01, TABLE-02 --------------------------------------------------------------------------

export const TABLE_01 = defineRule({
  id: 'TABLE-01',
  scopes: CONTENT_DOCS,
  messages: ['cell-span-not-positive', 'col-and-colgroup', 'span-not-positive', 'span-with-cols'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      if (el.name === 'td' || el.name === 'th') {
        // info§5.140.5, §5.140.6 (ADR 0066): XSD-valid but without a defined meaning, so a warning.
        for (const [attribute, unit, one] of [
          ['colspan', 'columns', 'column'],
          ['rowspan', 'rows', 'row'],
        ] as const) {
          const value = num(attr(el, attribute));
          if (value !== undefined && value < 1)
            report(
              el,
              'cell-span-not-positive',
              { value, unit, one },
              { attribute, severity: 'warning' },
            );
        }
      } else if (el.name === 'table') {
        if (kids(el, 'col').length > 0 && kids(el, 'colgroup').length > 0)
          report(el, 'col-and-colgroup');
      } else if (el.name === 'col' || el.name === 'colgroup') {
        const span = num(attr(el, 'span'));
        if (span !== undefined && span <= 0)
          report(el, 'span-not-positive', { span }, { attribute: 'span' });
        else if (
          el.name === 'colgroup' &&
          attr(el, 'span') !== undefined &&
          kids(el, 'col').length > 0
        )
          report(el, 'span-with-cols', {}, { attribute: 'span' });
      }
    }
  },
});

export const TABLE_02 = defineRule({
  id: 'TABLE-02',
  scopes: CONTENT_DOCS,
  messages: ['no-header-cell', 'duplicate-token'],
  check(ctx, report) {
    const headerIds = new Map<XmlElement, Set<string>>();
    const idsOf = (table: XmlElement): Set<string> => {
      let set = headerIds.get(table);
      if (!set) {
        set = new Set(
          qDescendants(table, 'th')
            .filter((th) => ctx.closest(th, 'table') === table)
            .map((th) => attr(th, 'id'))
            .filter((id): id is string => id !== undefined),
        );
        headerIds.set(table, set);
      }
      return set;
    };
    for (const el of ctx.elements) {
      if (!isQ(el, 'td', 'th')) continue;
      const headers = attr(el, 'headers');
      if (headers === undefined) continue;
      const table = ctx.closest(el, 'table');
      if (!table) continue;
      const seen = new Set<string>();
      for (const token of headers.split(/\s+/).filter((t) => t !== '')) {
        if (seen.has(token)) report(el, 'duplicate-token', { token }, { attribute: 'headers' });
        else if (!idsOf(table).has(token))
          report(el, 'no-header-cell', { token }, { attribute: 'headers' });
        seen.add(token);
      }
    }
  },
});

// ---- MEDIA-01, TRACK-01 --------------------------------------------------------------------------

const blank = (v: string | undefined): boolean => v !== undefined && v.trim() === '';

export const MEDIA_01 = defineRule({
  id: 'MEDIA-01',
  scopes: CONTENT_DOCS,
  messages: ['empty-url', 'missing-src'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'audio', 'video', 'source', 'track')) continue;
      const parent = ctx.parent(el);
      // A source in a picture has srcset and no src (HTML); only audio and video need it.
      if (el.name === 'source' && !(parent && isQ(parent, 'audio', 'video'))) continue;
      for (const attribute of el.name === 'video' ? ['src', 'poster'] : ['src'])
        if (blank(attr(el, attribute))) report(el, 'empty-url', { attribute }, { attribute });
      if (el.name === 'source' && attr(el, 'src') === undefined)
        report(el, 'missing-src', {}, { attribute: 'src' });
    }
  },
});

export const TRACK_01 = defineRule({
  id: 'TRACK-01',
  scopes: CONTENT_DOCS,
  messages: ['subtitles-without-srclang', 'default-kind-without-srclang'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'track') || attr(el, 'srclang') !== undefined) continue;
      const kind = attr(el, 'kind');
      if (kind === 'subtitles')
        report(el, 'subtitles-without-srclang', {}, { attribute: 'srclang' });
      else if (kind === undefined)
        report(
          el,
          'default-kind-without-srclang',
          {},
          { attribute: 'srclang', severity: 'warning' },
        );
    }
  },
});

// ---- LANG-02 -------------------------------------------------------------------------------------

const GRANDFATHERED = new Set(
  (
    'en-gb-oed i-ami i-bnn i-default i-enochian i-hak i-klingon i-lux i-mingo i-navajo i-pwn i-tao ' +
    'i-tay i-tsu sgn-be-fr sgn-be-nl sgn-ch-de art-lojban cel-gaulish no-bok no-nyn zh-guoyu ' +
    'zh-hakka zh-min zh-min-nan zh-xiang'
  ).split(' '),
);
const LANGTAG = new RegExp(
  '^(?:[a-z]{2,3}(?:-[a-z]{3}){0,3}|[a-z]{4}|[a-z]{5,8})' + // language, extlang
    '(?:-[a-z]{4})?' + // script
    '(?:-(?:[a-z]{2}|\\d{3}))?' + // region
    '(?:-(?:[a-z0-9]{5,8}|\\d[a-z0-9]{3}))*' + // variants
    '(?:-[0-9a-wy-z](?:-[a-z0-9]{2,8})+)*' + // extensions
    '(?:-x(?:-[a-z0-9]{1,8})+)?$', // private use
  'i',
);
const PRIVATE_USE = /^x(?:-[a-z0-9]{1,8})+$/i;

/** Whether a tag is well formed by RFC 5646 §2.1 (the syntax; the IANA registry is not consulted). */
export function isWellFormedLanguageTag(tag: string): boolean {
  return GRANDFATHERED.has(tag.toLowerCase()) || PRIVATE_USE.test(tag) || LANGTAG.test(tag);
}

/** What xs:language accepts: if the XSD already rejects an xml:lang, LANG-02 stays quiet. */
const XS_LANGUAGE = /^[a-zA-Z]{1,8}(-[a-zA-Z0-9]{1,8})*$/;

export const LANG_02 = defineRule({
  id: 'LANG-02',
  scopes: ALL_QTI_DOCS,
  messages: ['not-bcp47'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      for (const attribute of ['lang', 'xml:lang']) {
        const value = attr(el, attribute);
        if (value === undefined || value === '') continue;
        if (attribute === 'xml:lang' && !XS_LANGUAGE.test(value)) continue;
        if (!isWellFormedLanguageTag(value))
          report(el, 'not-bcp47', { attribute, value }, { attribute });
      }
      if (isQ(el, 'track')) {
        const value = attr(el, 'srclang');
        if (value !== undefined && (value === '' || !isWellFormedLanguageTag(value)))
          report(el, 'not-bcp47', { attribute: 'srclang', value }, { attribute: 'srclang' });
      }
    }
  },
});

// ---- BDO-01 --------------------------------------------------------------------------------------

export const BDO_01 = defineRule({
  id: 'BDO-01',
  scopes: CONTENT_DOCS,
  messages: ['missing-dir', 'auto-dir'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'bdo')) continue;
      const dir = attr(el, 'dir');
      if (dir === undefined) report(el, 'missing-dir', {}, { attribute: 'dir' });
      else if (dir === 'auto') report(el, 'auto-dir', {}, { attribute: 'dir' });
    }
  },
});

// ---- PAT-01 --------------------------------------------------------------------------------------

/** A whole pattern that is one variable reference is replaced at run time: TPL-02's. */
const WHOLE_REFERENCE = /^\{[A-Za-z_][\w.-]*\}$/;
// Not the {L} of \p{L}.
const REFERENCE = /(?<!\\[pP])\{[A-Za-z_][\w.-]*\}/g;

export const PAT_01 = defineRule({
  id: 'PAT-01',
  scopes: CONTENT_DOCS,
  messages: ['invalid-regex'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el)) continue;
      const attribute =
        el.name === 'qti-text-entry-interaction' || el.name === 'qti-extended-text-interaction'
          ? 'pattern-mask'
          : el.name === 'qti-pattern-match'
            ? 'pattern'
            : undefined;
      const value = attribute === undefined ? undefined : attr(el, attribute);
      if (attribute === undefined || value === undefined || value === '') continue;
      if (WHOLE_REFERENCE.test(value)) continue;
      // A reference inside the pattern is replaced by its value; check the rest.
      const reason = xsdRegexError(
        el.name === 'qti-pattern-match' ? value.replace(REFERENCE, 'a') : value,
      );
      if (reason) report(el, 'invalid-regex', { attribute, reason }, { attribute });
    }
  },
});

// ---- RUBRIC-02 -----------------------------------------------------------------------------------

export const RUBRIC_02 = defineRule({
  id: 'RUBRIC-02',
  scopes: CONTENT_DOCS,
  messages: ['no-view', 'no-view-nested'],
  check(ctx, report) {
    for (const el of ctx.elements) {
      if (!isQ(el, 'qti-rubric-block') || !blank(attr(el, 'view'))) continue;
      const parent = ctx.parent(el);
      // info§4.4.11 and §5.159.11 say it for the rubric block of a test and a test part only.
      if (parent && isQ(parent, 'qti-assessment-test', 'qti-test-part'))
        report(el, 'no-view', {}, { attribute: 'view' });
      else report(el, 'no-view-nested', {}, { attribute: 'view', severity: 'warning' });
    }
  },
});
