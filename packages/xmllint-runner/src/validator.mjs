// Long-lived child process that validates against XSD with libxml2-wasm (see index.mjs).
// It compiles each schema set once and keeps it, where the xmllint tool parses the 18 MB ASI schema
// again on every run (about 4 s).
// Protocol: the parent sends { id, set, files?, docs }; `files` (main schema first) only the first
// time a set is used by this child. The reply is { id, ok: true, errors } or { id, ok: false, message }.
import {
  ParseOption,
  XmlBufferInputProvider,
  XmlDocument,
  XmlLibError,
  XsdValidator,
  xmlRegisterInputProvider,
} from 'libxml2-wasm';

const validators = new Map();

/** One validator per set. Its files are read from memory, under a folder of their own. */
function compile(set, files) {
  const url = (fileName) => `${set}/${fileName}`;
  const buffers = Object.fromEntries(
    files.map((f) => [url(f.fileName), Buffer.from(f.contents, 'utf8')]),
  );
  xmlRegisterInputProvider(new XmlBufferInputProvider(buffers));
  const main = url(files[0].fileName);
  // The parsed schema must stay alive as long as the validator: neither is disposed.
  return XsdValidator.fromDoc(XmlDocument.fromBuffer(buffers[main], { url: main }));
}

/** The issues of one document, worded as the xmllint tool words them. */
function issues(validator, { fileName, contents }) {
  let kind = 'parser error ';
  let doc;
  try {
    // Entities of an internal DTD are substituted: libxml2 cannot validate a tree that keeps them.
    doc = XmlDocument.fromBuffer(Buffer.from(contents, 'utf8'), {
      option: ParseOption.XML_PARSE_NOENT,
    });
    kind = 'Schemas validity error ';
    validator.validate(doc);
    return [];
  } catch (e) {
    if (!(e instanceof XmlLibError)) throw e;
    const details = e.details?.length ? e.details : [{ message: e.message, line: 0 }];
    return details.map((d) => {
      const rawMessage = `${fileName}:${String(d.line)}: ${kind}: ${d.message.trim()}`;
      return { rawMessage, message: rawMessage, loc: { fileName, lineNumber: d.line } };
    });
  } finally {
    doc?.dispose();
  }
}

process.on('message', ({ id, set, files, docs }) => {
  try {
    if (files) validators.set(set, compile(set, files));
    const validator = validators.get(set);
    process.send({ id, ok: true, errors: docs.flatMap((d) => issues(validator, d)) });
  } catch (e) {
    process.send({ id, ok: false, message: e instanceof Error ? e.message : String(e) });
  }
});
process.on('disconnect', () => process.exit(0));
