/** Namespaces of the content-packaging profile for QTI 3 (CP 3.0.0 and 3.0.1 share them). */
export const CP_NAMESPACE = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';
export const CP_EXTENSION_NAMESPACE =
  'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_extensionv1p2';
export const LOM_NAMESPACE = 'http://ltsc.ieee.org/xsd/LOM';
export const CSM_NAMESPACE = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscsmd_v1p1';
export const QTI_METADATA_NAMESPACE = 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0';
export const AFA_DRD_NAMESPACE = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imsafa3p0drd_v1p0';

export const MANIFEST_PATH = 'imsmanifest.xml';

/** Schema locations written for CP 3.0.1 (ADR 0006). */
export const CP_301_SCHEMA_LOCATION =
  'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqtiv3p0p1_imscpv1p2_v1p0.xsd';
export const QTI_METADATA_SCHEMA_LOCATION =
  'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_metadatav3p0_v1p0.xsd';
export const LOM_SCHEMA_LOCATION =
  'https://purl.imsglobal.org/spec/md/v1p3/schema/xsd/imsmd_loose_v1p3p2.xsd';

/**
 * Resource types of CP 3.0.1 (the XSD enumeration, `ResourceType`), with the QTI content each
 * one is for. Writers use these names; readers also accept {@link RESOURCE_TYPE_ALIASES}.
 */
export const RESOURCE_TYPES = [
  'imsqti_item_xmlv3p0',
  'imsqti_test_xmlv3p0',
  'imsqti_section_xmlv3p0',
  'imsqti_stimulus_xmlv3p0',
  'imsqti_resprocessing_xmlv3p0',
  'imsqti_rptemplate_xmlv3p0',
  'imsqti_outcomes_xmlv3p0',
  'imsqti_fragment_xmlv3p0',
  'webcontent',
  'associatedcontent/learning-application-resource',
  'imslti_xmlv1p1',
  'imsltia_xmlv1p0',
  'controlfile',
  'resourcemetadata/xml',
  'resourceextmetadata/xml',
  'qtiusagedata/xml',
  'pls',
  'css2',
  'css3',
  'extension',
] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

/**
 * Names the Implementation Guide uses that differ from the XSD (impl§6, ADR 0015, PKG-02): read
 * both, write the XSD names.
 */
export const RESOURCE_TYPE_ALIASES: Readonly<Record<string, ResourceType>> = {
  imsqti_responseprocessing_xmlv3p0: 'imsqti_resprocessing_xmlv3p0',
  imsqti_usagedata_xmlv3p0: 'qtiusagedata/xml',
};
