// Resolves matrix rows to anchors in the official 1EdTech documents (fetched to spec/docs).
//
// The ASI Information Model 3.0 (info) uses systematic anchors:
//   Root_<Class>, Data_<Class>, Derived_<Class>, Abstract_<Class>          class description
//   {Root,Data,Derived}Characteristic_<Class>.Attr_<attr>                 XML attribute
//   {Root,Data,Abstract,Derived}Attribute_<Class>_<child>                 child element
// The XSD complexType for class X is "XDType". When the Information Model 3.0 has no anchor
// (e.g. a class introduced in 3.0.1) we fall back to the ASI 3.0.1 binding checklist
// (bind-3.0.1: CommonClasses_X, AbstractClass_X, DerivedClass_X, RootClasses).
// Metadata/LOM rows point to the Metadata binding (md-bind); CP rows to the packaging
// section of the Implementation Guide (impl), because CP 1.2 itself has no QTI 3 anchors.
//
// Output format: "<doc>§<section>#<anchor>" (section omitted when unknown).

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const MD = 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0';
const LOM = 'http://ltsc.ieee.org/xsd/LOM';
const IM_ALIASES = { 'xml:lang': ['language', 'lang'], 'xml:base': ['base'] };

function anchors(path) {
  if (!existsSync(path)) throw new Error(`${path} missing: run spec/fetch.sh`);
  const html = readFileSync(path, 'utf8');
  const names = new Set([...html.matchAll(/<a name="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\sid="([^"]+)"/g)) names.add(m[1]);
  // Section number of headings that carry an anchor: <hN><a name="X" />5.30 Title</hN>
  const section = new Map();
  for (const m of html.matchAll(/<h[1-6][^>]*>\s*<a name="([^"]+)"\s*\/?>(?:<\/a>)?\s*([A-Z]?\d+(?:\.\d+)*)\.?\s/g)) section.set(m[1], m[2]);
  return { names, section };
}

export class SpecRefs {
  constructor(docDir) {
    this.info = anchors(join(docDir, 'info.html'));
    this.bind = anchors(join(docDir, 'bind-asi-3.0.1.html'));
    this.md = anchors(join(docDir, 'md-bind.html'));
    this.impl = anchors(join(docDir, 'impl.html'));
    this.vocab = anchors(join(docDir, 'vocab.html'));
  }

  ref(doc, anchor, classAnchor) {
    const d = this[doc === 'bind-3.0.1' ? 'bind' : doc];
    // Prefer the anchor's own (sub)section number, e.g. §5.30.2 for a characteristic.
    const sec = d.section.get(anchor) ?? d.section.get(classAnchor);
    return `${doc}${sec ? `§${sec}` : ''}#${anchor}`;
  }

  classAnchor(cls) {
    for (const p of ['Root', 'Data', 'Derived', 'Abstract']) if (this.info.names.has(`${p}_${cls}`)) return `${p}_${cls}`;
    return null;
  }

  forElement(rec) {
    if (rec.ns === ASI) {
      const cls = rec.typeName?.replace(/DType$/, '');
      const a = cls && this.classAnchor(cls);
      if (a) return this.ref('info', a);
      for (const b of [`CommonClasses_${cls}`, `AbstractClass_${cls}`, `DerivedClass_${cls}`]) if (this.bind.names.has(b)) return this.ref('bind-3.0.1', b);
      // Fall back to the child-element anchor in a parent class, or any class that
      // lists the element as a child (abstract groups such as ResponseRuleGroup).
      for (const p of rec.parents ?? []) {
        const pcls = p.split('|')[1]?.replace(/DType$/, '');
        for (const pre of ['Root', 'Data', 'Abstract', 'Derived']) {
          const an = `${pre}Attribute_${pcls}_${rec.name}`;
          if (this.info.names.has(an)) return this.ref('info', an, this.classAnchor(pcls));
        }
      }
      const any = [...this.info.names].filter((n) => /^(Root|Data|Abstract|Derived)Attribute_/.test(n) && n.endsWith(`_${rec.name}`)).sort()[0];
      if (any) return this.ref('info', any, this.classAnchor(any.split('_')[1]));
      return null;
    }
    if (rec.external) {
      if (rec.ns === 'http://www.w3.org/1998/Math/MathML') return this.ref('info', 'MathML');
      if (rec.ns === 'http://www.w3.org/2001/10/synthesis') return this.ref('info', 'SSML');
      const inc = [...this.info.names].find((n) => /^AbstractAttribute_BlockGroup_include$/.test(n));
      return inc ? this.ref('info', inc, 'Abstract_BlockGroup') : null;
    }
    if (rec.ns === MD) {
      const cls = rec.typeName?.replace(/DType$/, '');
      for (const a of [`Root_${cls}`, `Data_${cls}`, `Derived_${cls}`]) if (this.md.names.has(a)) return this.ref('md', a);
      return this.ref('md', 'RootClasses');
    }
    if (rec.ns === LOM) return this.ref('md', 'LOM');
    // impl.html is a ReSpec document: section numbers are in <bdi class="secno">, not parsed.
    if (rec.ns?.includes('imscsmd')) return 'impl§6.4#h.efymfq62blg8';
    if (rec.ns?.includes('imsafa3p0drd')) return 'impl§5#h.gio2zmx6d5zb'; // §5.1 has a broken id ("#h.97nurriqqw6") in the source
    return 'impl§6#h.5esb962k7g83';
  }

  forAttribute(rec, a) {
    if (rec.ns !== ASI) return this.forElement(rec);
    const owners = [a.declaredIn, rec.typeName].filter(Boolean).map((t) => t.replace(/DType$/, ''));
    // The Information Model sometimes names a characteristic differently from its XML
    // attribute (IM "language" is bound to xml:lang on the root classes).
    const names = [a.name, ...(IM_ALIASES[a.name] ?? [])];
    for (const cls of owners) {
      for (const n of names) {
        for (const p of ['Root', 'Data', 'Derived', 'Abstract']) {
          const an = `${p}Characteristic_${cls}.Attr_${n}`;
          if (this.info.names.has(an)) return this.ref('info', an, this.classAnchor(cls));
        }
      }
    }
    for (const cls of owners) {
      const c = this.classAnchor(cls);
      if (c) return this.ref('info', c);
    }
    return this.forElement(rec);
  }

  forWildcard(rec) {
    if (rec.ns === ASI) {
      const cls = rec.typeName?.replace(/DType$/, '');
      for (const p of ['Root', 'Data', 'Derived', 'Abstract']) {
        const an = `${p}Characteristic_${cls}.Attr_dataExtension`;
        if (this.info.names.has(an)) return this.ref('info', an, this.classAnchor(cls));
      }
      return this.info.names.has('Extensions') ? this.ref('info', 'Extensions') : this.forElement(rec);
    }
    return this.forElement(rec);
  }
}
