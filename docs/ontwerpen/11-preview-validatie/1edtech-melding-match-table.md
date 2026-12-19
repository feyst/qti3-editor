**CONCEPT, niet ingediend.** Concepttekst voor een melding bij 1EdTech (ADR 0065, punt 5;
`docs/specs/07-open-vragen.md` punt 16). Indienen is externe communicatie en gebeurt alleen na akkoord
van de gebruiker. Hieronder de tekst zoals hij zou worden verstuurd.

---

# `qti-match-table-entry/@target-value` is typed as a base-type name instead of a value

**Specification:** QTI 3.0 Assessment, Section and Item (ASI) Information Model, section 7.23.2;
ASI XSD `imsqti_asiv3p0p1_v1p0.xsd` (3.0.1), also `imsqti_asiv3p0_v1p0.xsd` (3.0.0).

## Problem

The `target-value` of a match table entry is the value that `qti-lookup-outcome-value` assigns to the
outcome when the source matches. The XSD instead restricts it to the names of the base types, so a
match table that maps to an actual value is rejected, and the only valid match tables set the
outcome to a word such as `float`.

## XSD (ASI 3.0.1, `MatchTableEntryDType`)

```xml
<xs:attribute name="source-value" use="required" type="xs:int" />
<xs:attribute name="target-value" use="required">
    <xs:simpleType>
        <xs:restriction base="xs:string">
            <xs:enumeration value="boolean" />
            <xs:enumeration value="directedPair" />
            <xs:enumeration value="duration" />
            <xs:enumeration value="file" />
            <xs:enumeration value="float" />
            <xs:enumeration value="identifier" />
            <xs:enumeration value="integer" />
            <xs:enumeration value="pair" />
            <xs:enumeration value="point" />
            <xs:enumeration value="string" />
            <xs:enumeration value="uri" />
        </xs:restriction>
    </xs:simpleType>
</xs:attribute>
```

The annotation on this simple type is the BaseType documentation ("A base-type is simply a
description of a set of atomic values…").

## What the specification means

- Information Model, Table 7.23.2, `target-value`: Data Type `BaseTypeEnum`, but Description
  "The target value that is used to set the outcome when a match is found."
- Section 5.90 (MatchTable): "A matchTable transforms a source integer by finding the first
  qti-match-table-entry with an exact match to the source."
- Table 5.90.1, `default-value`: String; "The default outcome value to be used when no matching
  table entry is found. If omitted, the NULL value is used."
- Table 7.18.3, `target-value` of `InterpolationTableEntry`: same description, Data Type String;
  the XSD has `type="xs:string"` there.

The descriptions, the `default-value` and the parallel interpolation table all treat `target-value`
as a value of the outcome's base type. Only the data type says otherwise.

## Minimal example

Valid according to the text of the specification, rejected by the 3.0.1 XSD:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
    identifier="match-table-example" title="Match table example" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
    <qti-default-value><qti-value>0</qti-value></qti-default-value>
  </qti-outcome-declaration>
  <qti-outcome-declaration identifier="GRADE" cardinality="single" base-type="float">
    <qti-match-table default-value="0">
      <qti-match-table-entry source-value="1" target-value="10"/>
      <qti-match-table-entry source-value="2" target-value="20"/>
    </qti-match-table>
  </qti-outcome-declaration>
  <qti-item-body>
    <p>Answer: <qti-text-entry-interaction response-identifier="RESPONSE"/></p>
  </qti-item-body>
  <qti-response-processing>
    <qti-set-outcome-value identifier="SCORE">
      <qti-variable identifier="RESPONSE"/>
    </qti-set-outcome-value>
    <qti-lookup-outcome-value identifier="GRADE">
      <qti-variable identifier="SCORE"/>
    </qti-lookup-outcome-value>
  </qti-response-processing>
</qti-assessment-item>
```

Validation against `imsqti_asiv3p0p1_v1p0.xsd` (libxml2) gives exactly two errors, one per entry:

```
line 10: Element 'qti-match-table-entry', attribute 'target-value': [facet 'enumeration']
The value '10' is not an element of the set {'boolean', 'directedPair', 'duration', 'file',
'float', 'identifier', 'integer', 'pair', 'point', 'string', 'uri'}.
line 11: (same for '20')
```

Replacing `10` and `20` by `float` makes the item schema-valid, although GRADE would then be set to
a meaningless value.

## History

- QTI 2.1 XSD (`imsqti_v2p1.xsd`): the attribute is named `targetType`, type `xs:string`, so a
  value was accepted, but under a name that suggests a type.
- QTI 2.2 / 2.2.4 XSD: renamed to `targetValue`, with the same base-type enumeration as in 3.0.

We found no erratum for this.

## Suggested correction

Type `target-value` of `qti-match-table-entry` as a value, as for `qti-interpolation-table-entry`:
Data Type String in Table 7.23.2 and `type="xs:string"` in the XSD.
