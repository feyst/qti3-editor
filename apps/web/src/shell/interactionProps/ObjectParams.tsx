import {
  PARAM_VALUETYPES,
  addParamTo,
  paramsOfObject,
  removeParamFrom,
  setParamOn,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';

/**
 * The settings (`param`) of an `object` (ADR 0049 section 1, info section 7.29): name, value, whether
 * the value is data or a reference, and its type. Used by the media question (an object that
 * shows the file) and by the Embedded object on the page.
 */
export function ObjectParams({
  object,
  onChange,
}: {
  object: XmlElement;
  onChange: (next: XmlElement, step?: boolean) => void;
}) {
  const params = paramsOfObject(object);
  return (
    <PropertySection
      title={editorT('page.props.media.params')}
      count={params.length}
      defaultOpen={params.length > 0}
    >
      {params.length === 0 ? (
        <p className="qe-empty">{editorT('page.props.media.noParams')}</p>
      ) : null}
      {params.map((param, index) => (
        <fieldset className="qe-group" key={index}>
          <legend>{editorT('page.props.media.paramN', { n: index + 1 })}</legend>
          <TextRow
            id="media.paramName"
            label={editorT('page.props.media.paramName')}
            value={param.attributes['name'] ?? ''}
            onChange={(v) => {
              onChange(setParamOn(object, index, { name: v }));
            }}
          />
          <TextRow
            id="media.paramValue"
            label={editorT('page.props.media.paramValue')}
            value={param.attributes['value'] ?? ''}
            onChange={(v) => {
              onChange(setParamOn(object, index, { value: v }));
            }}
          />
          <Row id="media.paramValueType" label={editorT('page.props.media.paramValueType')}>
            {(f) => (
              <select
                {...f}
                className="qe-input"
                value={param.attributes['valuetype'] ?? 'DATA'}
                onChange={(e) => {
                  onChange(setParamOn(object, index, { valuetype: e.target.value }), true);
                }}
              >
                {PARAM_VALUETYPES.map((v) => (
                  <option key={v} value={v}>
                    {editorT(
                      v === 'DATA' ? 'page.props.media.paramData' : 'page.props.media.paramRef',
                    )}
                  </option>
                ))}
              </select>
            )}
          </Row>
          <TextRow
            id="media.paramType"
            label={editorT('page.props.media.paramType')}
            value={param.attributes['type'] ?? ''}
            onChange={(v) => {
              onChange(setParamOn(object, index, { type: v }));
            }}
          />
          <button
            type="button"
            className="qe-btn"
            data-control-id="media.paramRemove"
            onClick={() => {
              onChange(removeParamFrom(object, index), true);
            }}
          >
            {editorT('page.props.media.paramRemove', { n: index + 1 })}
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="qe-btn"
        data-control-id="media.paramAdd"
        onClick={() => {
          onChange(addParamTo(object), true);
        }}
      >
        {editorT('page.props.media.paramAdd')}
      </button>
    </PropertySection>
  );
}
