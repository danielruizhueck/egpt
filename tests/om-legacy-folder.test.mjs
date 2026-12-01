// om (em, 2026-12-01; An, SI Admin #104038 / #104040): a folder marked `legacy_folder: true` never moves,
// and when a folder does move the beings' Claude memory goes with it.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, lstatSync, readlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ensureContact, conversationPathOf, CONTACT_BOOKKEEPING_KEYS } from '../src/conversations-state.mjs';
import { moveClaudeProject, claudeProjectName } from '../src/claude-projects.mjs';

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

describe('moveClaudeProject: the memory follows the folder', () => {
  const setup = () => {
    const root = mkdtempSync(join(tmpdir(), 'om-claude-projects-'));
    const from = '/Users/x/.egpt/conversations/whatsapp/SI Admin - E&M-2610131705';
    const to = '/Users/x/.egpt/conversations/whatsapp/SI Admin - E&M';
    const src = join(root, claudeProjectName(from));
    mkdirSync(join(src, 'memory'), { recursive: true });
    writeFileSync(join(src, 'memory', 'MEMORY.md'), '- a line\n');
    return { root, from, to, src, dst: join(root, claudeProjectName(to)) };
  };
  it('names the project dir the way Claude Code does', () => {
    expect(claudeProjectName('/Users/ourmac/.egpt/conversations/whatsapp/SI Admin - E&M-2610131705'))
      .toBe('-Users-ourmac--egpt-conversations-whatsapp-SI-Admin---E-M-2610131705');
  });
  it('moves the whole project dir when the new one does not exist', async () => {
    const t = setup();
    try {
      expect(await moveClaudeProject(t.from, t.to, { projectsRoot: t.root })).toMatch(/^moved /);
      expect(existsSync(t.src)).toBe(false);
      expect(readFileSync(join(t.dst, 'memory', 'MEMORY.md'), 'utf8')).toBe('- a line\n');
    } finally { rmSync(t.root, { recursive: true, force: true }); }
  });
  it('links an empty memory/ in an existing new dir to the old one', async () => {
    const t = setup();
    try {
      mkdirSync(join(t.dst, 'memory'), { recursive: true });
      expect(await moveClaudeProject(t.from, t.to, { projectsRoot: t.root })).toMatch(/^linked /);
      expect(lstatSync(join(t.dst, 'memory')).isSymbolicLink()).toBe(true);
      expect(readlinkSync(join(t.dst, 'memory'))).toBe(join(t.src, 'memory'));
    } finally { rmSync(t.root, { recursive: true, force: true }); }
  });
  it('leaves a new memory/ that already has files alone', async () => {
    const t = setup();
    try {
      mkdirSync(join(t.dst, 'memory'), { recursive: true });
      writeFileSync(join(t.dst, 'memory', 'MEMORY.md'), '- new\n');
      expect(await moveClaudeProject(t.from, t.to, { projectsRoot: t.root })).toMatch(/^kept /);
      expect(readFileSync(join(t.dst, 'memory', 'MEMORY.md'), 'utf8')).toBe('- new\n');
    } finally { rmSync(t.root, { recursive: true, force: true }); }
  });
  it('does nothing when there was no old project dir', async () => {
    const root = mkdtempSync(join(tmpdir(), 'om-claude-projects-'));
    try { expect(await moveClaudeProject('/a/b', '/a/c', { projectsRoot: root })).toBe(null); }
    finally { rmSync(root, { recursive: true, force: true }); }
  });
});
