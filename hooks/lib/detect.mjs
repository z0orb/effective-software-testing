import path from 'node:path';

const DOC_OR_CONFIG_EXTS = new Set([
  '.md', '.mdx', '.txt', '.json', '.jsonc', '.yaml', '.yml', '.toml', '.ini', '.xml', '.svg', '.png', '.jpg', '.pdf', '.lock',
]);

const CODE_EXTS = new Set([
  '.cs', '.fs', '.vb', '.go', '.py', '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts',
  '.java', '.kt', '.kts', '.scala', '.php', '.rb', '.rs', '.c', '.cc', '.cpp', '.h', '.hpp', '.swift', '.dart', '.ex', '.exs',
]);

const EXCLUDED_BASENAME_PATTERNS = [
  /fake\./i,
  /stub\./i,
  /mock\./i,
  /spy\./i,
  /helper\./i,
  /helpers\./i,
  /builder\./i,
  /fixture\./i,
  /^conftest\.py$/i,
  /^test_helpers?\./i,
];

const TEST_FILENAME_PATTERNS = [
  /Tests?\.(cs|fs|java|kt|scala|php|swift)$/i,
  /_test\.(go|py|rb|rs|ex|exs|dart|js|ts|mjs|cjs)$/i,
  /^test_.+\.(py|rb|sh)$/i,
  /\.(test|spec)\.(js|jsx|mjs|cjs|ts|tsx|mts|cts)$/i,
  /Spec\.(scala|kt|java|rb)$/i,
  /_spec\.rb$/i,
];

const TEST_DIR_PATTERN = /(^|\/)(__tests__|tests|test|spec|specs)(\/|$)/i;

const TEST_COMMAND_PATTERNS = [
  /\bdotnet\s+test\b/i,
  /\bgo\s+test\b/i,
  /\bpytest\b/i,
  /\bpython3?\s+-m\s+(pytest|unittest)\b/i,
  /\b(npm|pnpm|yarn|bun)\s+(run\s+)?test\b/i,
  /\b(npx\s+)?(vitest|jest|mocha)\b/i,
  /\bnode\s+(--test|test)\b/i,
  /\bmvn\s+(.+\s)?test\b/i,
  /\bgradle(w)?\s+(.+\s)?test\b/i,
  /\bcargo\s+test\b/i,
  /\bphpunit\b/i,
  /\brspec\b/i,
  /\bmix\s+test\b/i,
];

function normalizePath(filePath) {
  return String(filePath || '').replace(/\\/g, '/');
}

export function isTestFile(filePath) {
  if (!filePath) return false;
  const normalized = normalizePath(filePath);
  const ext = path.extname(normalized).toLowerCase();
  if (!ext || DOC_OR_CONFIG_EXTS.has(ext) || !CODE_EXTS.has(ext)) return false;

  const base = path.basename(normalized);
  if (EXCLUDED_BASENAME_PATTERNS.some((re) => re.test(base))) return false;

  if (TEST_FILENAME_PATTERNS.some((re) => re.test(base))) return true;
  if (ext === '.rs' && TEST_DIR_PATTERN.test(normalized)) return true;
  if (TEST_DIR_PATTERN.test(normalized) && /(test|spec)/i.test(base)) return true;

  return false;
}

export function isSourceCodeFile(filePath) {
  if (!filePath) return false;
  const normalized = normalizePath(filePath);
  const ext = path.extname(normalized).toLowerCase();
  if (!ext || !CODE_EXTS.has(ext)) return false;
  return !isTestFile(filePath);
}

export function isTestCommand(commandLine) {
  if (!commandLine || typeof commandLine !== 'string') return false;
  return TEST_COMMAND_PATTERNS.some((re) => re.test(commandLine));
}
