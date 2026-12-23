# Clipboard corpus (ADR 0019, beslispunt 4)

Recordings of what Word and Google Docs put on the clipboard (`text/html`), with the requirement
that pasting each of them into the editor gives **XSD-valid QTI** (ASI 3.0.1) and loses no text.

One directory per recording:

```
clipboard-corpus/<name>/clipboard.html   the raw text/html of the clipboard, unedited
clipboard-corpus/<name>/meta.json        provenance and expectations
```

`meta.json`:

| Field                  | Meaning                                                                                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `source`               | `word`, `google-docs`, or another application                                                                                                                           |
| `appVersion`           | application and version, platform (e.g. `Word 365 16.x, Windows 11`)                                                                                                    |
| `capturedAt`           | date                                                                                                                                                                    |
| `synthetic`            | `true` when hand-written to resemble a recording; **real recordings replace these**                                                                                     |
| `description`          | what is in it                                                                                                                                                           |
| `expect.text`          | text fragments that must survive, in order                                                                                                                              |
| `expect.elements`      | QTI/XHTML elements that must be in the output (e.g. `ol`, `strong`, `span.qti-underline` (`tag.class`: a tag with a class)... as the conversion table of ADR 0019 says) |
| `expect.dropped`       | formatting the editor drops with a message (strike, highlight, colour, fonts)                                                                                           |
| `expect.noAltInvented` | `true`: images arrive without a made-up `alt` (the editor saves `alt=""` and warns)                                                                                     |

## Recording a real one

1. Copy the content in Word or Google Docs (Ctrl/Cmd+C).
2. In a browser console on any page: `document.addEventListener('paste', e => console.log(e.clipboardData.getData('text/html')), {once: true})`, then paste (Ctrl/Cmd+V) and copy the logged string into `clipboard.html` unchanged.
3. Fill `meta.json` with `synthetic: false`. Do not commit documents with personal or copyrighted content.

The paste test is skipped until the editor's paste pipeline exists (`src/clipboard.test.ts`).
