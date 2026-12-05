import { elementNames, sharedAttributesOf } from '@qti3-editor/qti-model';

/**
 * Every shared attribute name any element takes, read from the XSD through the model (no list of
 * our own): the control ids, the texts and the tests are built on this.
 */
export const SHARED_ATTRIBUTE_NAMES: readonly string[] = [
  ...new Set(elementNames().flatMap((e) => sharedAttributesOf(e).map((a) => a.name))),
];

/** `aria-live` becomes `page.attr.aria-live`: the id of the control and the key of its label. */
export const attributeControlId = (name: string): `page.attr.${string}` => `page.attr.${name}`;
