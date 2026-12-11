import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, delimiter, basename, relative } from 'node:path';
import { ROOT } from './store.mjs';

// Runs the user's local Claude Code CLI headlessly (`claude -p`) and streams
// its activity. This is the MVP's "AI backend": it uses the teacher's own
// Claude subscription. Swapping to the Claude API later only replaces this file.

let cachedBin = null;

/** Find the Claude Code executable. On Windows, prefer the real .exe over the .cmd shim. */
export function resolveClaudeBin() {
  if (cachedBin) return cachedBin;
  if (process.env.CLAUDE_BIN) return (cachedBin = { cmd: process.env.CLAUDE_BIN, shell: false });
  const dirs = (process.env.PATH ?? '').split(delimiter).filter(Boolean);
  if (process.platform === 'win32') {
    for (const d of dirs) {
      const exe = join(d, 'claude.exe');
      if (existsSync(exe)) return (cachedBin = { cmd: exe, shell: false });
      const shim = join(d, 'claude.cmd');
      if (existsSync(shim)) {
        const viaModules = join(d, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
        if (existsSync(viaModules)) return (cachedBin = { cmd: viaModules, shell: false });
        const m = /"%dp0%\\([^"]+\.exe)"/i.exec(readFileSync(shim, 'utf8'));
        if (m && existsSync(join(d, m[1]))) return (cachedBin = { cmd: join(d, m[1]), shell: false });
        return (cachedBin = { cmd: shim, shell: true });
      }
    }
  }
  return (cachedBin = { cmd: 'claude', shell: process.platform === 'win32' });
}

/** Turn a tool call into one short line a teacher can follow. */
function describeTool(name, input = {}) {
  const rel = (p) => (p ? relative(ROOT, p).replaceAll('\\', '/') : '');
  const file = rel(input.file_path ?? input.path ?? '');
  const page = /pages\/p0*(\d+)\.png$/.exec(file);
  const snap = /snaps\/(.+)\.png$/.exec(file);
  switch (name) {
    case 'Read':
      if (page) return `Looking at page ${page[1]}`;
      if (snap) return `Checking render: ${snap[1]}`;
      if (file.startsWith('skills/')) return `Reading guide ${basename(file)}`;
      if (file.endsWith('text.json')) return 'Reading the document text';
      return `Reading ${file}`;
    case 'Write':
      return `Writing ${file}`;
    case 'Edit':
      return `Editing ${file}`;
    case 'Bash':
      if (/snap\.mjs/.test(input.command ?? '')) return 'Rendering every step to check it';
      return `Running ${String(input.command ?? '').slice(0, 60)}`;
    case 'Glob':
    case 'Grep':
      return 'Searching the project';
    default:
      return name;
  }
}

/**
 * @param {object} o
 * @param {string} o.prompt
 * @param {string[]} o.allowedTools
 * @param {string} [o.resume] session id to continue
 * @param {(e: {kind: string, text: string}) => void} o.onEvent
 * @param {AbortSignal} [o.signal]
 * Rejects if the run fails; `err.sessionNotFound` means the session to resume no longer exists.
 */
export function runClaude({ prompt, allowedTools, resume, onEvent, signal, model }) {
  const bin = resolveClaudeBin();
  const args = [
    '-p',
    '--output-format', 'stream-json',
    '--verbose',
    // isolate from the user's personal settings so the allow-list below is the whole story
    '--setting-sources', 'project',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--tools', 'Read,Write,Edit,Glob,Grep,Bash',
    '--permission-mode', 'dontAsk',
    '--allowedTools', ...allowedTools,
  ];
  if (model || process.env.CR_MODEL) args.push('--model', model || process.env.CR_MODEL);
  if (resume) args.push('--resume', resume);

  return new Promise((resolvePromise, reject) => {
    const child = spawn(bin.cmd, args, {
      cwd: ROOT,
      shell: bin.shell,
      env: { ...process.env, CR_PORT: String(process.env.CR_PORT ?? 5317) },
      windowsHide: true,
    });
    let sessionId = resume ?? null;
    let result = null;
    let buf = '';
    let stderr = '';
    const onAbort = () => child.kill();
    signal?.addEventListener('abort', onAbort);

    child.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        let e;
        try {
          e = JSON.parse(line);
        } catch {
          continue;
        }
        if (e.session_id) sessionId = e.session_id;
        if (e.type === 'assistant' && Array.isArray(e.message?.content)) {
          for (const c of e.message.content) {
            if (c.type === 'text' && c.text?.trim()) onEvent({ kind: 'say', text: c.text.trim().slice(0, 600) });
            else if (c.type === 'tool_use') onEvent({ kind: 'tool', text: describeTool(c.name, c.input) });
          }
        } else if (e.type === 'result') {
          result = e;
        }
      }
    });
    child.stderr.on('data', (d) => (stderr += d.toString('utf8')));
    child.on('error', (err) => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Could not start Claude Code (${bin.cmd}): ${err.message}. Is the claude CLI installed and logged in?`));
    });
    child.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      if (!result) {
        reject(new Error(`Claude exited (code ${code}) without a result. ${stderr.slice(-800)}`));
        return;
      }
      if (result.is_error || result.subtype !== 'success') {
        const why = result.result || result.errors?.join('; ') || `Claude stopped early (${result.subtype}).`;
        reject(Object.assign(new Error(why), { sessionNotFound: result.startup_failure_reason === 'resume_target_not_found' || /No conversation found/i.test(why) }));
        return;
      }
      resolvePromise({
        sessionId,
        text: result.result ?? '',
        costUsd: result.total_cost_usd ?? 0,
        turns: result.num_turns ?? 0,
        denials: result.permission_denials ?? [],
      });
    });

    child.stdin.write(prompt);
    child.stdin.end();
  });
}
