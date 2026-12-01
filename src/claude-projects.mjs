// claude-projects.mjs — a conversation folder's Claude Code project dir follows the folder.
// om (em, 2026-12-01; An, SI Admin #104040: "hay que tomar en cuenta la ruta de la memoria y actualizarla").
//
// Claude Code keeps each working directory's memory/ and session files under
// <home>/.claude/projects/<the cwd with every non-alphanumeric character turned into '-'>. A being's cwd is
// its conversation folder, so when the spine moves that folder the next turn starts in a new project dir with
// an empty memory. This moves the old project dir onto the new name; when the new one already exists (a turn
// ran there first) and its memory/ is missing or empty, memory/ becomes a link to the old one. A non-empty
// memory/ on both sides is left alone and reported. Never throws: returns one line saying what it did, or null.
import { rename as fsRename, readdir as fsReaddir, rmdir as fsRmdir, symlink as fsSymlink, lstat as fsLstat } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

export const claudeProjectName = (absPath) => String(absPath).replace(/[^a-zA-Z0-9]/g, '-');

export async function moveClaudeProject(fromDir, toDir, { projectsRoot = join(homedir(), '.claude', 'projects'), io = {} } = {}) {
  const rename = io.rename ?? fsRename;
  const readdir = io.readdir ?? fsReaddir;
  const rmdir = io.rmdir ?? fsRmdir;
  const symlink = io.symlink ?? fsSymlink;
  const lstat = io.lstat ?? fsLstat;
  const exists = async (p) => { try { await lstat(p); return true; } catch { return false; } };
  const src = join(projectsRoot, claudeProjectName(fromDir));
  const dst = join(projectsRoot, claudeProjectName(toDir));
  try {
    if (src === dst || !(await exists(src))) return null;
    if (!(await exists(dst))) { await rename(src, dst); return `moved ${src} -> ${dst}`; }
    const srcMem = join(src, 'memory');
    const dstMem = join(dst, 'memory');
    if (!(await exists(srcMem))) return null;
    if (await exists(dstMem)) {
      const inside = await readdir(dstMem).catch(() => null);
      if (!inside || inside.length) return `kept ${dstMem} (it has files); the old memory stays in ${srcMem}`;
      await rmdir(dstMem);
    }
    await symlink(srcMem, dstMem);
    return `linked ${dstMem} -> ${srcMem}`;
  } catch (e) {
    return `could not carry ${src} over: ${e?.message ?? e}`;
  }
}
