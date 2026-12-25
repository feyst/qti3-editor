import type { DialogRequest, PageEditor } from '@qti3-editor/editor';
import { ObjectInsertDialog } from '../ObjectInsertDialog';
import { LinkDialog } from './LinkDialog';
import { MarkDetailDialog, RubyDialog } from './MoreFormatDialogs';
import { TableDialog } from './TableDialog';

/**
 * The dialogs of the page that a flow plane shows for itself: table (info§5.142), link, object,
 * ruby and the marks with a value. `null` for a request the plane draws otherwise.
 */
export function PlaneDialogs({
  request,
  editor,
  close,
}: {
  request: DialogRequest | null;
  editor: () => PageEditor | null;
  close: () => void;
}) {
  const target = { editor, close };
  if (request?.kind === 'table') return <TableDialog target={target} />;
  if (request?.kind === 'link') return <LinkDialog target={target} request={request} />;
  if (request?.kind === 'objectInsert') return <ObjectInsertDialog target={target} />;
  if (request?.kind === 'ruby') return <RubyDialog target={target} request={request} />;
  if (request?.kind === 'markDetail') return <MarkDetailDialog target={target} request={request} />;
  return null;
}
