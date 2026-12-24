/**
 * Changes to the copy of an item that goes to the player, so that the player can run it.
 *
 * Citolab qti-components 9.6.2 does not register `qti-context-declaration` as a variable, has no
 * `QTI_CONTEXT`, and throws from `processResponse()` when a `qti-variable` names something it
 * does not know (see `docs/ontwerpen/11-preview-validatie/citolab-issues.md`, issue 1). The
 * values of context variables come from outside the item and do not change during a session, so
 * the copy can carry them as outcome variables with a default value:
 *
 * - a `qti-context-declaration` becomes a `qti-outcome-declaration` whose default is the value of
 *   the scenario, or else the declaration's own default;
 * - `qti-field-value` on `QTI_CONTEXT` becomes a variable with the value of that field;
 * - a `qti-variable` that names nothing declared gets a declaration without a value (NULL);
 * - the picture of a graphic interaction written as `object` becomes an `img`: QTI 3.0 allows
 *   both, but the player looks only for `img` and throws without it, so the areas and the
 *   object to drag never appear (citolab-issues.md, issue 23; walkthrough QTI 2.x corpus, H1).
 *
 * The author's document is never touched: this works on the parsed copy the transformer hands
 * over. Every change is reported, so the preview can say what it did.
 */

/** Values from outside the item, per context variable; a field of QTI_CONTEXT is `QTI_CONTEXT.<field>`. */
export type ContextValues = Readonly<Record<string, string | readonly string[] | null>>;

export interface PreviewAdjustment {
  kind: 'context-variable' | 'context-field' | 'undeclared-variable' | 'picture';
  /** The name the author used: the variable, or `QTI_CONTEXT.<field>`; for a picture its file. */
  identifier: string;
  /** The value the player got; empty: no value (NULL). */
  value: string[];
  /** The identifier of the variable in the copy, for the adapter to hide it from the outcomes. */
  playerIdentifier: string;
}

/** The interactions whose picture the player measures and places areas or objects on. */
const GRAPHIC = new Set([
  'qti-hotspot-interaction',
  'qti-graphic-associate-interaction',
  'qti-graphic-gap-match-interaction',
  'qti-graphic-order-interaction',
  'qti-select-point-interaction',
  'qti-position-object-interaction',
  'qti-position-object-stage',
]);

const BUILT_IN = new Set(['completionStatus', 'numAttempts', 'duration']);
const CONTEXT_RECORD = 'QTI_CONTEXT';

const elementsNamed = (root: Element, name: string): Element[] =>
  Array.from(root.getElementsByTagName('*')).filter((el) => el.localName === name);

const childElements = (el: Element): Element[] =>
  Array.from(el.childNodes).filter((n): n is Element => n.nodeType === 1);

const asList = (v: string | readonly string[] | null): string[] =>
  v === null ? [] : typeof v === 'string' ? [v] : [...v];

/** How the preview treats a portable custom interaction (PCI). */
export interface PciOptions {
  /** What stands in place of a question whose module does not run. */
  notice: string;
  /**
   * Set only when the author asked to run the code of the package: the address of a package file
   * as the item names it, or nothing when the package has no such file.
   */
  file?: (href: string) => string | undefined;
  /** The text of a package file, for the module configuration files. */
  text?: (href: string) => string | undefined;
  /**
   * The other scripts of the package, for the module file `href`: each by its path relative to the
   * folder of that file, without `.js` (`helper`, `lib/chart`, `../shared/util`), with its address.
   * A module names its neighbours that way (`define(['./helper'], …)`); the player loads every
   * module it is given by its own address, so each neighbour gets one too (ADR 0071).
   */
  scripts?: (href: string) => ReadonlyArray<{ path: string; url: string }>;
}

/** What `primary-` and `secondary-configuration` are when they are not written (XSD). */
const CONFIGURATIONS = [
  ['primary-configuration', 'modules/module_resolution.js'],
  ['secondary-configuration', 'modules/fallback_module_resolution.js'],
] as const;

/** The paths per module of a configuration file (impl§3.7.12.2: JSON with `paths`). */
function configuredPaths(source: string | undefined): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (source === undefined) return out;
  let paths: unknown;
  try {
    paths = (JSON.parse(source) as { paths?: unknown } | null)?.paths;
  } catch {
    return out;
  }
  if (typeof paths !== 'object' || paths === null) return out;
  for (const [id, value] of Object.entries(paths)) {
    const list = (Array.isArray(value) ? value : [value]).filter(
      (v): v is string => typeof v === 'string',
    );
    out.set(id, list);
  }
  return out;
}

/** Settings that steer the player itself: an item must not point it at code somewhere else. */
const PLAYER_SETTINGS = /^data-(require-|base-url$|components-)/;

const notice = (doc: XMLDocument, pci: Element, message: string): void => {
  const ns = doc.documentElement.namespaceURI;
  const box = doc.createElementNS(ns, 'div');
  const prompt = childElements(pci).find((el) => el.localName === 'qti-prompt');
  for (const node of Array.from(prompt?.childNodes ?? [])) box.appendChild(node);
  const p = doc.createElementNS(ns, 'p');
  p.textContent = message;
  box.appendChild(p);
  pci.replaceWith(box);
};

/**
 * The id under which RequireJS asks for `path` (relative to the folder of the module file, without
 * `.js`) from the module `id`: relative to the folder of the id, `.` and `..` resolved as RequireJS
 * does (a `..` that leaves the top stays).
 */
export function moduleId(id: string, path: string): string {
  const parts = [...id.split('/').slice(0, -1), ...path.split('/')];
  const out: string[] = [];
  for (const part of parts) {
    if (part === '.' || part === '') continue;
    if (part === '..' && out.length > 0 && out[out.length - 1] !== '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

/**
 * Writes into the copy one list of modules with the addresses of the package files to load: from
 * the configuration files (info§5.77), a path on a module overriding them (info§7.17.2). Returns
 * the module that starts the interaction, or nothing when the package has no file for it.
 */
function resolveModules(
  doc: XMLDocument,
  pci: Element,
  file: (href: string) => string | undefined,
  read: PciOptions['text'],
  scripts: PciOptions['scripts'],
): string | undefined {
  const list = childElements(pci).find((el) => el.localName === 'qti-interaction-modules');
  const [primary, secondary] = CONFIGURATIONS.map(([attribute, fallback]) =>
    configuredPaths(read?.(list?.getAttribute(attribute) ?? fallback)),
  );
  const own = new Map(
    (list ? childElements(list) : [])
      .filter((el) => el.localName === 'qti-interaction-module')
      .map((el) => [el.getAttribute('id') ?? '', el]),
  );
  const written = (id: string, name: string, configured: Map<string, string[]> | undefined) => {
    const path = own.get(id)?.getAttribute(name);
    return path === null || path === undefined ? (configured?.get(id) ?? []) : [path];
  };
  const ns = doc.documentElement.namespaceURI;
  const resolved = doc.createElementNS(ns, 'qti-interaction-modules');
  const ids = new Set([...own.keys(), ...(primary?.keys() ?? []), ...(secondary?.keys() ?? [])]);
  const loaded: string[] = [];
  const add = (id: string, first: string, second?: string) => {
    const module = doc.createElementNS(ns, 'qti-interaction-module');
    module.setAttribute('id', id);
    module.setAttribute('primary-path', first);
    if (second !== undefined) module.setAttribute('fallback-path', second);
    resolved.appendChild(module);
    loaded.push(id);
  };
  const neighbours: Array<[string, string]> = [];
  for (const id of ids) {
    const found = [
      ...written(id, 'primary-path', primary),
      ...written(id, 'fallback-path', secondary),
    ].flatMap((href) => {
      const url = file(href);
      return url === undefined ? [] : [{ href, url }];
    });
    const [first, second] = found;
    if (first === undefined) continue;
    add(id, first.url, second?.url);
    for (const script of scripts?.(first.href) ?? [])
      neighbours.push([moduleId(id, script.path), script.url]);
  }
  // A neighbour is named by the module relative to its own id, as RequireJS resolves it.
  for (const [id, url] of neighbours) if (!loaded.includes(id) && !ids.has(id)) add(id, url);
  list?.remove();
  if (loaded.length > 0) pci.appendChild(resolved);
  const wanted = pci.getAttribute('module') ?? own.keys().next().value;
  if (wanted === undefined || !loaded.includes(wanted)) return undefined;
  pci.setAttribute('module', wanted);
  return wanted;
}

/**
 * A PCI module is a script, and the player runs it with the rights of the page. So nothing of a
 * PCI reaches the player unless `file` is given, and then only modules that are files of the
 * package (info§5.77: `primary-path`, `fallback-path`), never an address elsewhere.
 */
function adaptPci(doc: XMLDocument, options: PciOptions): void {
  for (const pci of elementsNamed(doc.documentElement, 'qti-portable-custom-interaction')) {
    const { file } = options;
    if (!file) {
      notice(doc, pci, options.notice);
      continue;
    }
    const wanted = resolveModules(doc, pci, file, options.text, options.scripts);
    const found = wanted !== undefined;
    if (!found) {
      notice(doc, pci, options.notice);
      continue;
    }
    for (const name of Array.from(pci.attributes, (a) => a.name))
      if (PLAYER_SETTINGS.test(name)) pci.removeAttribute(name);
  }
}

/** Adapts the parsed copy in place and returns what was changed. */
export function adaptForPlayer(
  doc: XMLDocument,
  values: ContextValues = {},
  pci: PciOptions = { notice: '' },
): PreviewAdjustment[] {
  adaptPci(doc, pci);
  const root = doc.documentElement;
  const ns = root.namespaceURI;
  const make = (name: string): Element => doc.createElementNS(ns, name);
  const out: PreviewAdjustment[] = [];

  const outcome = (
    identifier: string,
    cardinality: string,
    baseType: string | null,
    list: readonly string[],
  ): Element => {
    const decl = make('qti-outcome-declaration');
    decl.setAttribute('identifier', identifier);
    decl.setAttribute('cardinality', cardinality);
    if (baseType !== null) decl.setAttribute('base-type', baseType);
    if (list.length > 0) {
      const def = make('qti-default-value');
      for (const v of list) {
        const value = make('qti-value');
        value.textContent = v;
        def.appendChild(value);
      }
      decl.appendChild(def);
    }
    return decl;
  };
  /** New declarations go before the item body, where the other declarations are. */
  const declare = (decl: Element): void => {
    const body = childElements(root).find((el) => el.localName === 'qti-item-body');
    root.insertBefore(decl, body ?? null);
  };

  // 1. Context declarations become outcome declarations with the value from outside as default.
  for (const ctx of elementsNamed(root, 'qti-context-declaration')) {
    const identifier = ctx.getAttribute('identifier') ?? '';
    const cardinality = ctx.getAttribute('cardinality') ?? 'single';
    const own = elementsNamed(ctx, 'qti-value').map((v) => v.textContent);
    const given = Object.hasOwn(values, identifier) ? asList(values[identifier] ?? null) : own;
    // A record keeps its own default: its values carry field identifiers this copy must not lose.
    const keep = cardinality === 'record';
    const decl = outcome(identifier, cardinality, ctx.getAttribute('base-type'), keep ? [] : given);
    if (keep) for (const child of childElements(ctx)) decl.appendChild(child.cloneNode(true));
    ctx.replaceWith(decl);
    out.push({
      kind: 'context-variable',
      identifier,
      value: keep ? own : given,
      playerIdentifier: identifier,
    });
  }

  const declared = new Set<string>(BUILT_IN);
  for (const el of Array.from(root.getElementsByTagName('*')))
    if (el.localName.endsWith('-declaration')) declared.add(el.getAttribute('identifier') ?? '');
  const fresh = (base: string): string => {
    let id = base;
    for (let n = 2; declared.has(id); n += 1) id = `${base}_${String(n)}`;
    declared.add(id);
    return id;
  };

  // 2. A field of QTI_CONTEXT becomes a variable of its own.
  const fields = new Map<string, string>();
  for (const fv of elementsNamed(root, 'qti-field-value')) {
    const [only, ...rest] = childElements(fv);
    if (rest.length > 0 || only?.localName !== 'qti-variable') continue;
    if (only.getAttribute('identifier') !== CONTEXT_RECORD) continue;
    const field = fv.getAttribute('field-identifier') ?? '';
    const name = `${CONTEXT_RECORD}.${field}`;
    let playerIdentifier = fields.get(field);
    if (playerIdentifier === undefined) {
      playerIdentifier = fresh(`${CONTEXT_RECORD}_${field.replace(/[^A-Za-z0-9_]/g, '_')}`);
      fields.set(field, playerIdentifier);
      const value = asList(values[name] ?? null);
      declare(outcome(playerIdentifier, 'single', 'string', value.slice(0, 1)));
      out.push({
        kind: 'context-field',
        identifier: name,
        value: value.slice(0, 1),
        playerIdentifier,
      });
    }
    const variable = make('qti-variable');
    variable.setAttribute('identifier', playerIdentifier);
    fv.replaceWith(variable);
  }

  // 3. A variable that names nothing declared gets a declaration without a value.
  for (const ref of elementsNamed(root, 'qti-variable')) {
    const identifier = ref.getAttribute('identifier') ?? '';
    // `item.VARIABLE` belongs to tests, not to an item on its own.
    if (identifier === '' || identifier.includes('.') || declared.has(identifier)) continue;
    declared.add(identifier);
    declare(outcome(identifier, 'single', 'string', []));
    out.push({ kind: 'undeclared-variable', identifier, value: [], playerIdentifier: identifier });
  }

  // 4. The picture of a graphic interaction as an `img`, with the same file, size and text.
  for (const el of Array.from(root.getElementsByTagName('*'))) {
    if (!GRAPHIC.has(el.localName)) continue;
    for (const obj of childElements(el)) {
      if (obj.localName !== 'object') continue;
      if (!(obj.getAttribute('type') ?? '').startsWith('image/')) continue;
      const data = obj.getAttribute('data') ?? '';
      const img = make('img');
      img.setAttribute('src', data);
      img.setAttribute('alt', obj.textContent.replace(/\s+/g, ' ').trim());
      for (const name of ['width', 'height', 'id', 'class'])
        if (obj.hasAttribute(name)) img.setAttribute(name, obj.getAttribute(name) ?? '');
      obj.replaceWith(img);
      out.push({ kind: 'picture', identifier: data, value: [], playerIdentifier: '' });
    }
  }
  return out;
}

/**
 * Removes from the player's copy of a test the pre-conditions and branch rules inside a nonlinear
 * test part: the standard ignores them there (info§2.8.3; for a section §4.2.9, for an item ref
 * §5.6.8), but the player applies them and skips a section, or ends the test where the editor goes
 * on (citolab-issues.md, issue 24; walkthrough branch rules, H3). A pre-condition of the part
 * itself still counts (§5.159.7) and stays. Returns how many rules went.
 */
export function dropRulesOfNonlinearParts(root: Element): number {
  let dropped = 0;
  for (const part of elementsNamed(root, 'qti-test-part')) {
    if (part.getAttribute('navigation-mode') !== 'nonlinear') continue;
    for (const rule of [
      ...elementsNamed(part, 'qti-pre-condition'),
      ...elementsNamed(part, 'qti-branch-rule'),
    ]) {
      if (rule.parentElement === part) continue;
      rule.remove();
      dropped++;
    }
  }
  return dropped;
}
