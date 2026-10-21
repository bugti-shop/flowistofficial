/** Keep drawing data in the existing synced content field, outside editable HTML. */
const ATTACHMENT = /<span\s+data-note-sketch="([^"]*)"\s+hidden><\/span>/g;
export const splitNoteSketch = (content: string): { html: string; sketch: string } => {
  let sketch = '';
  const html = content.replace(ATTACHMENT, (_, encoded: string) => {
    try { sketch = decodeURIComponent(encoded); } catch { /* Preserve readable note text. */ }
    return '';
  });
  return { html, sketch };
};
export const attachNoteSketch = (html: string, sketch: string): string => {
  const text = splitNoteSketch(html).html;
  return sketch ? `${text}<span data-note-sketch="${encodeURIComponent(sketch).replace(/"/g, '%22')}" hidden></span>` : text;
};
