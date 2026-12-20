import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf8');
    if (!raw || !raw.trim()) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function writeJson(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

export function getStatePath(payload) {
  const artifactDir = payload?.artifactDirectoryPath;
  if (typeof artifactDir === 'string' && artifactDir.trim().length > 0) {
    return path.join(artifactDir, 'scratch', '.est_hook_state.json');
  }
  return path.join(os.tmpdir(), 'est_hook_state.json');
}

function defaultConversationState() {
  return {
    modifiedTestFiles: [],
    pendingWarnings: [],
    testsRunAfterLastEdit: true,
    lastTestCommand: '',
    lastTestFailed: false,
    stopGateTriggered: false,
  };
}

function readAllState(statePath) {
  try {
    if (!fs.existsSync(statePath)) return {};
    const data = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

export function loadConversationState(payload) {
  const convId = payload?.conversationId || 'default';
  const all = readAllState(getStatePath(payload));
  const current = all[convId];
  return {
    ...defaultConversationState(),
    ...(current && typeof current === 'object' ? current : {}),
  };
}

export function saveConversationState(payload, convState) {
  const convId = payload?.conversationId || 'default';
  const statePath = getStatePath(payload);
  try {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    const all = readAllState(statePath);
    all[convId] = convState;
    const tmpPath = `${statePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(all, null, 2), 'utf8');
    fs.renameSync(tmpPath, statePath);
  } catch {
    // Fail open if state persistence is unavailable.
  }
}

export function extractTargetPath(args) {
  if (!args || typeof args !== 'object') return '';
  return String(args.Path || args.TargetFile || args.file_path || args.path || '');
}

export function extractWrittenContent(toolName, args) {
  if (!args || typeof args !== 'object') return '';
  if (typeof args.Content === 'string') return args.Content;
  if (typeof args.CodeContent === 'string') return args.CodeContent;
  if (typeof args.Replacement === 'string') return args.Replacement;
  if (typeof args.ReplacementContent === 'string') return args.ReplacementContent;

  if (Array.isArray(args.Edits)) {
    return args.Edits.map((e) => (typeof e?.Replacement === 'string' ? e.Replacement : '')).join('\n');
  }
  if (Array.isArray(args.ReplacementChunks)) {
    return args.ReplacementChunks.map((c) => (typeof c?.ReplacementContent === 'string' ? c.ReplacementContent : '')).join('\n');
  }
  return '';
}

export function isFullFileWriteTool(toolName) {
  return toolName === 'write_file' || toolName === 'write_to_file';
}
