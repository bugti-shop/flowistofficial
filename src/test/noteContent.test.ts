import { describe, expect, it } from 'vitest';
import { hasMeaningfulNoteContent } from '@/utils/noteContent';
describe('new note content', () => {
 it.each(['', ' ', '<p><br></p>', '<div>&nbsp;</div>'])('does not create untouched text %s', content => expect(hasMeaningfulNoteContent({ type: 'regular', content })).toBe(false));
 it('does not create a blank sketch', () => expect(hasMeaningfulNoteContent({ type:'sketch',content:JSON.stringify({layers:[{strokes:[],images:[]}],pageMeta:[{}]})})).toBe(false));
 it('keeps a single stroke', () => expect(hasMeaningfulNoteContent({type:'sketch',content:JSON.stringify({layers:[{strokes:[{points:[{x:1,y:1}]}]}]})})).toBe(true));
 it('keeps drawings on older pages', () => expect(hasMeaningfulNoteContent({type:'sketch',content:JSON.stringify({layers:[],pages:[[{images:[{src:'drawing'}]}]]})})).toBe(true));
 it('keeps entered text', () => expect(hasMeaningfulNoteContent({content:'<p>Hello</p>'})).toBe(true));
});
