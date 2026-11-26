import type { XmlElement } from '@qti3-editor/qti-model';

/**
 * The attributes every node and every attribute-bearing mark carries (vlak.md section 1.1, group J).
 * Everything the model does not interpret goes in `extra` and is written back unchanged (ADR 0002:
 * lossless). All values keep their lexical form.
 */
export interface CommonAttrs {
  id: string | null;
  /** `class` split on white space; QTI shared-vocabulary tokens and own classes. */
  classes: string[];
  /** ADR 0016: the editor writes `lang`; `xmlLang` is only kept when read. */
  lang: string | null;
  xmlLang: string | null;
  dir: string | null;
  /** The authoring label (never shown as a name). */
  label: string | null;
  role: string | null;
  /** `aria-*` attributes by full name. */
  aria: Record<string, string>;
  /** `data-*` attributes by full name (including `data-catalog-idref`, `data-ssml`, ...). */
  data: Record<string, string>;
  /** Every other attribute by qualified name. */
  extra: Record<string, string>;
}

export const commonDefaults = (): Record<keyof CommonAttrs, { default: unknown }> => ({
  id: { default: null },
  classes: { default: [] },
  lang: { default: null },
  xmlLang: { default: null },
  dir: { default: null },
  label: { default: null },
  role: { default: null },
  aria: { default: {} },
  data: { default: {} },
  extra: { default: {} },
});

/** Attributes the editor never keeps on the model: editor-only notes. */
export const EDITOR_ONLY_ATTRIBUTES = new Set(['data-paste-note']);

/**
 * Splits the attributes of an XML element. `specific` names go to the returned `specific` map
 * (lexical strings), the common ones into {@link CommonAttrs}, the rest into `extra`.
 */
export function readAttributes(
  el: XmlElement,
  specific: readonly string[] = [],
): { common: CommonAttrs; specific: Record<string, string | null> } {
  const common: CommonAttrs = {
    id: null,
    classes: [],
    lang: null,
    xmlLang: null,
    dir: null,
    label: null,
    role: null,
    aria: {},
    data: {},
    extra: {},
  };
  const spec: Record<string, string | null> = Object.fromEntries(specific.map((n) => [n, null]));
  for (const [name, value] of Object.entries(el.attributes)) {
    if (value === undefined) continue;
    if (name in spec) spec[name] = value;
    else if (name === 'id') common.id = value;
    else if (name === 'class' && value.trim() !== '')
      common.classes = value.split(/\s+/).filter(Boolean);
    else if (name === 'lang') common.lang = value;
    else if (name === 'xml:lang') common.xmlLang = value;
    else if (name === 'dir') common.dir = value;
    else if (name === 'label') common.label = value;
    else if (name === 'role') common.role = value;
    else if (name.startsWith('aria-')) common.aria[name] = value;
    else if (name.startsWith('data-')) common.data[name] = value;
    else common.extra[name] = value;
  }
  return { common, specific: spec };
}

/** The inverse of {@link readAttributes}: a plain attribute record for an XML element. */
export function writeAttributes(
  common: Partial<CommonAttrs>,
  specific: Record<string, string | null | undefined> = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (k: string, v: string | null | undefined) => {
    if (v !== null && v !== undefined) out[k] = v;
  };
  put('id', common.id);
  if (common.classes?.length) out['class'] = common.classes.join(' ');
  put('lang', common.lang);
  put('xml:lang', common.xmlLang);
  put('dir', common.dir);
  put('label', common.label);
  put('role', common.role);
  Object.assign(out, common.aria, common.data, common.extra);
  for (const [k, v] of Object.entries(specific)) put(k, v);
  return out;
}

export function pickCommon(attrs: Record<string, unknown>): CommonAttrs {
  return {
    id: (attrs['id'] as string | null) ?? null,
    classes: (attrs['classes'] as string[] | undefined) ?? [],
    lang: (attrs['lang'] as string | null) ?? null,
    xmlLang: (attrs['xmlLang'] as string | null) ?? null,
    dir: (attrs['dir'] as string | null) ?? null,
    label: (attrs['label'] as string | null) ?? null,
    role: (attrs['role'] as string | null) ?? null,
    aria: (attrs['aria'] as Record<string, string> | undefined) ?? {},
    data: (attrs['data'] as Record<string, string> | undefined) ?? {},
    extra: (attrs['extra'] as Record<string, string> | undefined) ?? {},
  };
}
