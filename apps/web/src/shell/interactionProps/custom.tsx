import { xmlSource } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import type { InteractionPropsContext } from '.';

/** Properties of the old custom interaction: nothing to set, only what it is and its XML. */
export function CustomProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  return (
    <>
      <PropertySection title={editorT('page.props.custom.title')} count={0}>
        <p className="qe-hint">{editorT('page.props.custom.readOnly')}</p>
      </PropertySection>
      <PropertySection title={editorT('page.props.custom.xml')} count={1} defaultOpen={false}>
        <pre className="qe-ix-source" tabIndex={0}>
          {xmlSource(ctx.xml)}
        </pre>
      </PropertySection>
    </>
  );
}
