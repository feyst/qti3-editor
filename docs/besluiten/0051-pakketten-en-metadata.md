# 0051 — Pakketten en metadata (ontwerpstap 10)

Datum: 2026-12-05 · Status: besloten (team, op advies van de jury)

## Context
Drie varianten, blind beoordeeld met spec-oordeel in Chromium en WebKit
(`docs/ontwerpen/10-pakketten-metadata/jury.md`): C "De paklijst" 64/75, D "The register" 61, B "File ›
Info, zoals in Word" 46. Alleen C zet de volledige LOM in de UI (dekkingsaudit rij 9); alle drie tonen
de QTI-metadata alleen-lezen met toolVendor en scoringMode bewerkbaar (rij 8). B mist een groot deel
van de LOM (ook status, version, learningResourceType) en vervangt de talenlijst door één waarde, in
strijd met md§2.7.1.3 en PKG-06.

## Keuze
Variant C: het pakket als **paklijst** — een eigen pagina met het aankomstverslag dat blijft staan,
de problemen bovenaan met hun oplossing, en per bestand een etiket dat per veld zegt of de auteur het
invult of de editor. De volledige LOM: vaste velden voor wat docenten gebruiken, de rest via
*Add a line…* per rubriek; afgeraden velden achteraan met "not advised for QTI", wel schrijfbaar.

Overnemen uit D:
- het **register** als tweede weergave (tabel met een rij per bestand, Ctrl+D, Ctrl+Shift+End,
  "Set for 200 rows", weergaven met aantallen), met dezelfde rekenbladbediening als het pakketblad van
  ADR 0050 (Ctrl+Shift+K);
- de tabel "Label said / Item says" en het opslagverslag.

Overnemen uit B:
- *Point to* met "same name, other capitals" voorgekozen;
- de AfA-zin bij het bestand van een variant;
- "[Compatibility Mode]" in de titelbalk bij een 3.0.0-pakket.

## Herstellen in C
1. De fix-keuzelijst voert pas uit na Enter, niet bij een pijltoets (WCAG 3.2.2).
2. Contrast van keuzelijst en toetsaanduiding in donker (nu 1,12:1).
3. De statusregel bij F8 leest één melding voor, niet 150 bestandsnamen.
4. Bij openen geen stille manifest-LOM en geen geraden taal (spec-oordeel A1, ADR 0038).
   Een vreemd element in `imscp:file/imscp:metadata` (A2):
   - het blijft bewaard en staat in het aankomstverslag;
   - bewaren en geldig blijven gaan niet altijd samen. De CP-XSD heeft daar `##other` met
     `processContents="strict"`, dus de output is alleen geldig als het schema van dat element
     beschikbaar is;
   - is het schema niet beschikbaar, dan meldt de editor een XSD-fout met *Remove*, en is de export
     geblokkeerd tot het weg is (ADR 0013);
   - de editor gooit het element nooit stil weg.
5. Een bereik van vragen in één keer selecteren (Shift+pijl, Ctrl+A in de lijst).

## Beslispunten
1. **Pagina én tabel:** de paklijst is de standaard, het register de tweede weergave voor werk aan
   veel bestanden.
2. **LOM:** volledig instelbaar zoals hierboven; een gelezen afgeraden veld staat als regel in het
   etiket met dezelfde opmerking.
3. **Taal van het pakket:** volgens de aanvulling op ADR 0038 — nooit stil wijzigen bij openen of
   opslaan; instellen zet de inhoudstaal voorop en daarna de gebruikte talen, zonder iets weg te laten.
   Eén functie in `packages/qti-model` voor de talenlijst, gedeeld door etiket, PKG-06 en de fix.
4. **Bestandsnamen:**
   - de extensie staat vast bij hernoemen;
   - verboden tekens worden geweigerd, net als een naam die alleen in hoofdletters verschilt;
   - een spatie geeft een waarschuwing met een voorstel (koppelteken);
   - houdt de auteur de spatie, dan schrijft de editor elke verwijzing als URI-referentie met `%20`
     (`file/@href` en de verwijzingen in de documenten zijn `xs:anyURI`). In de zip blijft de naam
     met een spatie.
5. **Opslaan met fouten:** *Solve it first* is de standaard; *Save anyway* biedt "Mark … as a draft"
   (standaard aan, schrijft `lifeCycle/status = draft`). De controle noemt ook wat in de zip verloren
   gaat (AfA DRD, ADR 0015).
6. **PKG-01** blijft een error (aanvulling ADR 0025); de paklijst noemt het "a file that is left over"
   met *Keep* en *Remove*.

## Gevolgen
- Model: een functie voor de talenlijst van het pakket; `usedBy`, `retargetReference` en
  `removeReferences` in `packages/qti-model/src/cp` voor de herstelacties.
- Bouw in `apps/web` na de toets-samensteller (ADR 0046) en samen met het pakketblad van ADR 0050.
