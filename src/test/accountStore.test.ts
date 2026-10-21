import { describe, it, expect } from 'vitest';
import { isAccountSetting, noteSignature } from '@/utils/accountStore';

describe('account data rules', () => {
  it('keeps sign-in and device details on the device only', () => {
    expect(isAccountSetting('googleUser')).toBe(false);
    expect(isAccountSetting('flowist_admin_bypass')).toBe(false);
    expect(isAccountSetting('flowist_trial_start')).toBe(false);
    expect(isAccountSetting('onboarding_completed')).toBe(false);
  });

  it('saves folders, sections and preferences to the account', () => {
    expect(isAccountSetting('folders')).toBe(true);
    expect(isAccountSetting('todoFolders')).toBe(true);
    expect(isAccountSetting('todoSections')).toBe(true);
    expect(isAccountSetting('theme')).toBe(true);
  });

  it('detects a note edit without reading the whole body', () => {
    const a = { id: '1', title: 'A', content: 'hello', updatedAt: new Date(1) };
    expect(noteSignature(a)).toBe(noteSignature({ ...a }));
    expect(noteSignature(a)).not.toBe(noteSignature({ ...a, content: 'hello!' }));
    expect(noteSignature(a)).not.toBe(noteSignature({ ...a, isDeleted: true }));
  });
});
