import { describe, expect, it } from 'vitest';
import { oauthReturnPath } from '@/lib/oauth-return-path';
import { agentSectionPath } from '@/lib/browser-navigation';
import { recordSummary } from '@/lib/mcp/records';
describe('private agent integrations', () => {
  it.each(['//outside.example', '/\\outside.example', '/bad\npath', 'https://outside.example'])('rejects external or unsafe return %s', value => expect(oauthReturnPath(value)).toBe('/'));
  it('preserves the consent ID and fragment', () => expect(oauthReturnPath('/.lovable/oauth/consent?authorization_id=abc#confirm')).toBe('/.lovable/oauth/consent?authorization_id=abc#confirm'));
  it.each(['isHidden', 'isProtected', 'isDeleted', 'isArchived'])('omits %s notes', flag => expect(recordSummary('note', 'n', { title: 'private', [flag]: true }, true)).toBeNull());
  it('returns note content without attachments or tokens', () => expect(recordSummary('note', 'n', { title: 'Title', content: '<p>Text</p>', attachments: [{ url: 'private' }], accessToken: 'private' }, true)).toEqual({ id: 'n', kind: 'note', title: 'Title', type: '', content: ' Text ' }));
  it('rejects unsupported browser destinations', () => expect(() => agentSectionPath('__proto__')).toThrow());
  it('opens the existing habit screen', () => expect(agentSectionPath('habits')).toBe('/todo/habits'));
});
