import path from 'node:path';
import { readStdinJson, writeJson, loadConversationState, saveConversationState } from './lib/io.mjs';

function main() {
  const payload = readStdinJson();
  const state = loadConversationState(payload);

  if (!Array.isArray(state.pendingWarnings) || state.pendingWarnings.length === 0) {
    writeJson({ injectSteps: [], terminationBehavior: '' });
    return;
  }

  const lines = state.pendingWarnings.map((w) => {
    const base = path.basename(w.file || 'test file');
    return `- [${w.code}] ${base}:${w.line} — ${w.message}`;
  });

  state.pendingWarnings = [];
  saveConversationState(payload, state);

  writeJson({
    injectSteps: [
      {
        systemMessage: {
          systemMessage:
            `[Effective Software Testing Audit] Review these warnings before continuing:\n${lines.join('\n')}`,
        },
      },
    ],
    terminationBehavior: '',
  });
}

try {
  main();
} catch {
  writeJson({ injectSteps: [], terminationBehavior: '' });
}
