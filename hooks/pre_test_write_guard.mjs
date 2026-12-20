import { readStdinJson, writeJson, extractTargetPath, extractWrittenContent, isFullFileWriteTool } from './lib/io.mjs';
import { isTestFile } from './lib/detect.mjs';
import { checkHardBlocks } from './lib/analyzer.mjs';

function main() {
  const payload = readStdinJson();
  const toolCall = payload?.toolCall || {};
  const toolName = String(toolCall.name || '');
  const args = toolCall.args || {};

  const targetPath = extractTargetPath(args);
  if (!isTestFile(targetPath)) {
    writeJson({ decision: 'allow' });
    return;
  }

  const content = extractWrittenContent(toolName, args);
  const { blocked, reasons } = checkHardBlocks({
    filePath: targetPath,
    content,
    isFullFileWrite: isFullFileWriteTool(toolName),
  });

  if (blocked) {
    writeJson({
      decision: 'deny',
      reason: `Blocked by effective-software-testing anti-tautology guard:\n- ${reasons.join('\n- ')}`,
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
