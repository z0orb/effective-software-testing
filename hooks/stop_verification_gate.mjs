import path from 'node:path';
import { readStdinJson, writeJson, loadConversationState, saveConversationState } from './lib/io.mjs';

function main() {
  const payload = readStdinJson();

  if (payload?.terminationReason !== 'NO_TOOL_CALL' || payload?.continuationActive === true) {
    writeJson({ decision: 'allow' });
    return;
  }

  const state = loadConversationState(payload);
  if (!Array.isArray(state.modifiedTestFiles) || state.modifiedTestFiles.length === 0) {
    writeJson({ decision: 'allow' });
    return;
  }

  if (state.stopGateTriggered === true) {
    writeJson({ decision: 'allow' });
    return;
  }

  if (!state.testsRunAfterLastEdit) {
    state.stopGateTriggered = true;
    saveConversationState(payload, state);
    const files = state.modifiedTestFiles.map((f) => path.basename(f)).join(', ');
    writeJson({
      decision: 'continue',
      reason: `Test or source files were modified (${files}), but the test suite has not been executed since the last edit. Run the relevant test command now, verify all tests pass, and confirm assertions would fail if the target behavior were broken.`,
    });
    return;
  }

  if (state.lastTestFailed) {
    state.stopGateTriggered = true;
    saveConversationState(payload, state);
    writeJson({
      decision: 'continue',
      reason: `The most recent test run (${state.lastTestCommand || 'test command'}) failed. Investigate and fix the failure (or confirm if an intentional TDD RED test was requested) and re-run before finishing.`,
    });
    return;
  }

  writeJson({ decision: 'allow' });
}

try {
  main();
} catch {
  writeJson({ decision: 'allow' });
}
