/**
 * Whether the folder of a file is plainly the home of that one file, so the tree folds it into the
 * item (which shows by its title). A CAT package keeps every item in a folder named after the item,
 * after its file or after a technical id such as "i15211315856879705" (walkthrough import 23 Dec, H7).
 * A folder the teacher made, with a name of words, stays, also with one document.
 */
export function isOwnFolder(
  file: { id: string; folder: string; identifier?: string | undefined },
  itemsInFolder: number,
): boolean {
  if (file.folder === '' || itemsInFolder !== 1) return false;
  const folderName = file.folder.slice(file.folder.lastIndexOf('/') + 1);
  const stem = file.id.slice(file.id.lastIndexOf('/') + 1).replace(/\.[^.]*$/, '');
  if (folderName === stem || (file.identifier !== undefined && folderName === file.identifier))
    return true;
  return !/\s/.test(folderName) && (folderName.match(/\d/g) ?? []).length >= 6;
}
