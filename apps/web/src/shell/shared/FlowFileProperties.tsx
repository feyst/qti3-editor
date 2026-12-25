import { cp } from '@qti3-editor/qti-model';
import { useShell } from '../context';
import { StimulusProperties } from './StimulusProperties';
import { st } from './texts';

/** The *whole document* tab of a page of its own: a shared text has settings, an included file none. */
export function FlowFileProperties({ path }: { path: string }) {
  const { controller } = useShell();
  const file = controller.packageData()?.files.find((f) => f.path === path);
  return file && cp.bytesToText(file.bytes).includes('<qti-assessment-stimulus') ? (
    <StimulusProperties path={path} />
  ) : (
    <p className="qe-empty">{st('view.fileNote', { path })}</p>
  );
}
