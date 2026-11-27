/**
 * English source texts of the media, drawing and upload editors (overige.md 1.2, 2.2-2.4).
 * Every sentence is one key with named placeholders; `_one`/`_other` are plural forms.
 */
export const MEDIA_TEXTS: Record<string, string> = {
  // The scoring choice as it stands in a sentence (also the names of the four words).
  'editor.ix.scoring.auto': 'scored automatically',
  'editor.ix.scoring.human': 'scored by a person',
  'editor.ix.scoring.externalMachine': 'scored by another system',
  'editor.ix.scoring.none': 'not scored',
  'editor.ix.scoring.label': 'Who scores this answer',
  'editor.ix.scoring.pointsLabel': 'Highest score, in points',
  'editor.ix.scoring.storedIn': 'Score stored in',
  'editor.ix.scoring.chosen': 'This answer is now {{how}}.',

  // ---- media ----
  'editor.ix.media.sentence.unlimited':
    'Students can play this {{howOften}} and must play it at least {{minPlays}} times. It starts {{start}} and at the end it {{atEnd}}. The item records how often it was played ({{answerName}}).',
  'editor.ix.media.sentence.limited':
    'Students can play this {{howOften}} {{maxPlays}} times and must play it at least {{minPlays}} times. It starts {{start}} and at the end it {{atEnd}}. The item records how often it was played ({{answerName}}).',
  'editor.ix.media.field.howOften': 'How often it can be played',
  'editor.ix.media.field.maxPlays': 'Most plays',
  'editor.ix.media.field.minPlays': 'Fewest plays',
  'editor.ix.media.field.start': 'How it starts',
  'editor.ix.media.field.atEnd': 'What happens at the end',
  'editor.ix.media.field.answerName': 'Answer name',
  'editor.ix.media.howOften.any': 'as often as they like',
  'editor.ix.media.howOften.atMost': 'at most',
  'editor.ix.media.start.press': 'when they press play',
  'editor.ix.media.start.auto': 'by itself',
  'editor.ix.media.atEnd.stops': 'stops',
  'editor.ix.media.atEnd.again': 'starts again',
  'editor.ix.media.playsRefused':
    'Not changed: the fewest plays cannot be more than the most plays, and both are whole numbers.',
  'editor.ix.media.playsAtMost_one': 'at most {{count}} time',
  'editor.ix.media.playsAtMost_other': 'at most {{count}} times',
  'editor.ix.media.playsAny': 'as often as they like',
  'editor.ix.media.shown.audio': 'Audio',
  'editor.ix.media.shown.video': 'Video',
  'editor.ix.media.shown.object': 'Other media',
  'editor.ix.media.facts':
    '{{shown}}, {{files}} file(s), {{tracks}} text track(s), played {{plays}}, {{scoring}}.',
  'editor.ix.media.noFile': 'no file yet',
  'editor.ix.media.tracksTitle': 'Subtitles and other text tracks',
  'editor.ix.media.filesTitle': 'Files',
  'editor.ix.media.addTrack': 'Add a text track',
  'editor.ix.media.addFile': 'Add another format',
  'editor.ix.media.trackAdded': 'Text track added. Type its name.',
  'editor.ix.media.fileAdded': 'File added. Type its path.',
  'editor.ix.media.trackRemoved': 'Text track removed.',
  'editor.ix.media.fileRemoved': 'File removed.',
  'editor.ix.media.trackDefaultOn': 'This text track is shown by default.',
  'editor.ix.media.trackDefaultOff': 'This text track is no longer shown by default.',
  'editor.ix.media.trackN': 'text track {{n}}',
  'editor.ix.media.trackName': 'Name of text track {{n}}',
  'editor.ix.media.trackPlaceholder': 'Name, for example English',
  'editor.ix.media.shownByDefault': 'Shown by default',
  'editor.ix.media.shownByDefaultLabel': 'Shown by default, {{name}}',
  'editor.ix.media.removeTrack': 'Remove {{name}}',
  'editor.ix.media.fileName': 'Path of file {{n}}',
  'editor.ix.media.removeFile': 'Remove file {{n}}',
  'editor.ix.media.shownAsLost':
    'Other files and the text tracks are not kept when the media is shown as an object.',
  'editor.ix.media.try.play': 'Play',
  'editor.ix.media.try.played_one': 'Played {{count}} time.',
  'editor.ix.media.try.played_other': 'Played {{count}} times.',

  // ---- drawing ----
  'editor.ix.drawing.sentence':
    'Students draw on this picture with the drawing tools of the test and hand in the result as a picture. This answer is {{scoring}}.',
  'editor.ix.drawing.sentence.points':
    'Students draw on this picture with the drawing tools of the test and hand in the result as a picture. This answer is {{scoring}}, for at most {{points}} points ({{scoreName}}).',
  'editor.ix.drawing.facts': 'Drawing on a picture: {{picture}}, {{scoring}}.',
  'editor.ix.drawing.undescribed': 'picture not described yet',
  'editor.ix.drawing.noNonVisual':
    'There is no way to draw without seeing the picture. Offer an alternative for this question (step 7).',
  'editor.ix.drawing.try.canvas': 'Drawing area',
  'editor.ix.drawing.try.handIn': 'Hand in',
  'editor.ix.drawing.try.handedIn': 'Handed in: your drawing, as a picture.',
  'editor.ix.drawing.try.empty': 'Handed in without a drawing.',

  // ---- upload ----
  'editor.ix.upload.sentence.any':
    'Students hand in one file of any type. This answer is {{scoring}}.',
  'editor.ix.upload.sentence.any.points':
    'Students hand in one file of any type. This answer is {{scoring}}, for at most {{points}} points ({{scoreName}}).',
  'editor.ix.upload.sentence.listed':
    'Students hand in one file of a type listed above. This answer is {{scoring}}.',
  'editor.ix.upload.sentence.listed.points':
    'Students hand in one file of a type listed above. This answer is {{scoring}}, for at most {{points}} points ({{scoreName}}).',
  'editor.ix.upload.facts': 'File upload: {{types}}, {{scoring}}.',
  'editor.ix.upload.anyType': 'any file type',
  'editor.ix.upload.button': 'Choose a file',
  'editor.ix.upload.typesTitle': 'File types students may hand in',
  'editor.ix.upload.removeType': 'Remove {{type}}',
  'editor.ix.upload.addType': 'Add a file type',
  'editor.ix.upload.otherType': 'Another type…',
  'editor.ix.upload.otherTypeLabel': 'Another file type, for example application/pdf',
  'editor.ix.upload.otherAdd': 'Add',
  'editor.ix.upload.notMime': 'This is not a file type. Use the form type/subtype, like image/png.',
  'editor.ix.upload.typeAdded': 'File type {{type}} added.',
  'editor.ix.upload.typeRemoved': 'File type {{type}} removed.',
  'editor.ix.upload.anyHint': 'No types listed: students can hand in any file.',
  'editor.ix.upload.type.pdf': 'PDF document',
  'editor.ix.upload.type.png': 'PNG picture',
  'editor.ix.upload.type.jpeg': 'JPEG picture',
  'editor.ix.upload.type.text': 'Plain text',
  'editor.ix.upload.type.word': 'Word document',
  'editor.ix.upload.type.zip': 'ZIP archive',
  'editor.ix.upload.type.mp4': 'MP4 video',
  'editor.ix.upload.try.legend': 'Pick a file to hand in',
  'editor.ix.upload.try.accepted': '{{name}} is accepted.',
  'editor.ix.upload.try.rejected': '{{name}} is not accepted. Allowed types: {{types}}.',

  // ---- insert dialogs and gallery ----
  'editor.ix.dialog.media.title': 'Audio or video',
  'editor.ix.dialog.media.src': 'File in the package (path)',
  'editor.ix.dialog.media.srcHint':
    'Type the path of the file in the package, for example media/rainforest.mp4.',
  'editor.ix.dialog.media.kind': 'Shown as',
  'editor.ix.dialog.drawing.title': 'Drawing on a picture',
  'editor.ix.dialog.drawing.src': 'Picture file or address',
  'editor.ix.dialog.drawing.alt': 'Description for people who cannot see the picture',
  'editor.ix.dialog.drawing.needsDescription': 'Describe the picture to continue.',
  'editor.ix.dialog.needsFile': 'Give the path of the file first.',
  'editor.ix.dialog.insert': 'Insert',
  'editor.ix.insert.mediaInserted':
    'Audio or video question inserted. Type the question or instruction.',
  'editor.ix.insert.drawingInserted':
    'Drawing question inserted. Type the question or instruction.',
  'editor.ix.insert.uploadInserted':
    'File upload question inserted. Type the question or instruction.',
};
