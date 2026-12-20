import fs from 'node:fs';
import { readStdinJson, writeJson, extractTargetPath, loadConversationState, saveConversationState } from './lib/io.mjs';
import { isTestFile, isSourceCodeFile, isTestCommand } from './lib/detect.mjs';
import { analyzeSoftSmells } from './lib/analyzer.mjs';

function main() {
  const payload = readStdinJson();
  const toolCall = payload?.toolCall || {};
  const toolName = String(toolCall.name || '');
  const args = toolCall.args || {};

  const state = loadConversationState(payload);
  let changed = false;

  if (toolName === 'run_command') {
    const cmd = String(args.CommandLine || args.command || '');
    if (isTestCommand(cmd)) {
      state.testsRunAfterLastEdit = true;
      state.lastTestCommand = cmd;
      state.lastTestFailed = Boolean(payload?.error);
      state.stopGateTriggered = false;
      changed = true;
    }
  } else {
    const targetPath = extractTargetPath(args);
    if (isTestFile(targetPath)) {
      if (!state.modifiedTestFiles.includes(targetPath)) {
        state.modifiedTestFiles.push(targetPath);
      }
      state.testsRunAfterLastEdit = false;
      state.stopGateTriggered = false;
      changed = true;

      if (fs.existsSync(targetPath)) {
        try {
          const content = fs.readFileSync(targetPath, 'utf8');
          const smells = analyzeSoftSmells({ filePath: targetPath, content });
          const existingKeys = new Set(state.pendingWarnings.map((w) => `${w.file}:${w.code}`));
          for (const smell of smells) {
            const key = `${targetPath}:${smell.code}`;
            if (!existingKeys.has(key)) {
              state.pendingWarnings.push({ file: targetPath, ...smell });
              existingKeys.add(key);
            }
          }
          state.pendingWarnings = state.pendingWarnings.slice(-8);
        } catch {
          // Ignore unreadable files.
        }
      }
    } else if (isSourceCodeFile(targetPath) && state.modifiedTestFiles.length > 0) {
      state.testsRunAfterLastEdit = false;
      state.stopGateTriggered = false;
      changed = true;
    }
  }

  if (changed) {
    saveConversationState(payload, state);
  }

  writeJson({});
}

try {
  main();
} catch {
  writeJson({});
}
