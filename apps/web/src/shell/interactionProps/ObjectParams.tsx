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
import { AddButton, DeleteButton, List, ListRow } from '../panel/lists';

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
      <List label={editorT('page.props.media.params')}>
        {params.map((param, index) => (
          <ListRow as="fieldset" className="qe-group" key={index}>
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
            <DeleteButton
              name={editorT('props.list.delete.setting', { n: index + 1 })}
              label={editorT('props.list.delete.setting', { n: index + 1 })}
              deleted={editorT('props.list.deleted.setting', { n: index + 1 })}
              controlId="media.paramRemove"
              onDelete={() => {
                onChange(removeParamFrom(object, index), true);
              }}
            />
          </ListRow>
        ))}
        <AddButton
          label={editorT('props.list.add.setting')}
          added={editorT('props.list.added.setting')}
          controlId="media.paramAdd"
          onAdd={() => {
            onChange(addParamTo(object), true);
            return true;
          }}
        />
      </List>
    </PropertySection>
  );
}
