// om (em, 2026-12-01; An, SI Admin #104038 / #104040): a folder marked `legacy_folder: true` never moves,
// (When a folder does move, upstream's claude-memory.mjs carries the memory along.)
import { describe, it, expect } from 'vitest';
import { ensureContact, conversationPathOf, CONTACT_BOOKKEEPING_KEYS } from '../src/conversations-state.mjs';

const WA = 'whatsapp';
const A = 'AAAAAAAAAAAAAAaaa111';
const entry = (slug, pushedName, extra = {}) => ({ slug, conversation_path: conversationPathOf(WA, slug), pushedName, ...extra });
const stateOf = (bucket) => ({ contacts: { [WA]: bucket } });

describe('legacy_folder: true keeps the folder', () => {
  it('a marked -yymmddhhmm folder does not drop its stamp', () => {
    const r = ensureContact(stateOf({ [A]: entry('E&M finanzas-2610160829', 'E&M finanzas', { legacy_folder: true }) }), WA, A, { pushedName: 'E&M finanzas' });
    expect([r.renamedFrom, r.renamedTo]).toEqual([null, null]);
    expect(r.slug).toBe('E&M finanzas-2610160829');
  });
  it('…not even when the group is renamed', () => {
    const r = ensureContact(stateOf({ [A]: entry('E&M finanzas-2610160829', 'E&M finanzas', { legacy_folder: true }) }), WA, A, { pushedName: 'Finanzas E&M' });
    expect(r.renamedTo).toBe(null);
    expect(r.slug).toBe('E&M finanzas-2610160829');
  });
  it('an unmarked legacy folder still follows its title, as upstream', () => {
    const r = ensureContact(stateOf({ [A]: entry('E&M finanzas-2610160829', 'E&M finanzas') }), WA, A, { pushedName: 'E&M finanzas' });
    expect(r.renamedTo).toBe('E&M finanzas');
  });
  it('the marker is registry bookkeeping, never configuration', () => {
    expect(CONTACT_BOOKKEEPING_KEYS.has('legacy_folder')).toBe(true);
  });
});
