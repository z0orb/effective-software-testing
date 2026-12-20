import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { isTestFile, isSourceCodeFile, isTestCommand } from '../hooks/lib/detect.mjs';
import { checkHardBlocks, analyzeSoftSmells } from '../hooks/lib/analyzer.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function runHook(relPath, payload) {
  const hookPath = path.join(ROOT, relPath);
  const res = spawnSync(process.execPath, [hookPath], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.equal(res.status, 0, `Hook ${relPath} exited with ${res.status}: ${res.stderr}`);
  return JSON.parse(res.stdout.trim());
}

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'est-hook-test-'));
}

test('isTestFile_VariousPaths_ClassifiesAccurately', () => {
  const cases = [
    ['src/WalletTests.cs', true],
    ['src/OrderTest.java', true],
    ['pkg/calc_test.go', true],
    ['tests/test_wallet.py', true],
    ['src/wallet.spec.ts', true],
    ['src/wallet.test.mjs', true],
    ['tests/integration.rs', true],
    ['src/Wallet.cs', false],
    ['src/FakeClock.cs', false],
    ['src/OrderStub.ts', false],
    ['src/MockRepo.py', false],
    ['tests/conftest.py', false],
    ['tests/test_helper.py', false],
    ['docs/testing.md', false],
    ['hooks.json', false],
  ];

  const results = cases.map(([p]) => [p, isTestFile(p)]);
  assert.deepEqual(results, cases);
});

test('isSourceCodeFile_CodeVsTestsAndDocs_ClassifiesAccurately', () => {
  assert.equal(isSourceCodeFile('src/Wallet.cs'), true);
  assert.equal(isSourceCodeFile('pkg/calc.go'), true);
  assert.equal(isSourceCodeFile('src/WalletTests.cs'), false);
  assert.equal(isSourceCodeFile('README.md'), false);
});

test('isTestCommand_CommonRunners_DetectsAccurately', () => {
  const positive = [
    'dotnet test',
    'go test ./...',
    'pytest tests/',
    'python -m unittest',
    'npm test',
    'pnpm run test',
    'node --test tests/hooks.test.mjs',
    'cargo test',
    'mvn test',
    'npx vitest run',
  ];
  const negative = [
    'git status',
    'dotnet build',
    'ls -la',
    'npm install',
  ];

  assert.deepEqual(positive.map(isTestCommand), positive.map(() => true));
  assert.deepEqual(negative.map(isTestCommand), negative.map(() => false));
});

test('checkHardBlocks_TautologiesAndSilentCatches_BlocksCorrectly', () => {
  const reflexiveCs = checkHardBlocks({
    content: '[Test] public void T() { Assert.That(result, Is.EqualTo(result)); }',
    isFullFileWrite: false,
  });
  assert.equal(reflexiveCs.blocked, true);

  const constantJs = checkHardBlocks({
    content: "test('t', () => { expect(true).toBe(true); });",
    isFullFileWrite: false,
  });
  assert.equal(constantJs.blocked, true);

  const constantPy = checkHardBlocks({
    content: 'def test_bad():\n    assert 1 == 1\n',
    isFullFileWrite: false,
  });
  assert.equal(constantPy.blocked, true);

  const emptyCatch = checkHardBlocks({
    content: '[Test] public void T() { try { Pay(0); } catch (Exception) {} Assert.That(1, Is.EqualTo(1)); }',
    isFullFileWrite: false,
  });
  assert.equal(emptyCatch.blocked, true);

  const bareExceptPass = checkHardBlocks({
    content: 'def test_swallow():\n    try:\n        pay(0)\n    except ValueError:\n        pass\n',
    isFullFileWrite: false,
  });
  assert.equal(bareExceptPass.blocked, true);

  const assertionlessFull = checkHardBlocks({
    content: '[Test] public void T() { var w = new Wallet(10); w.Pay(5); }',
    isFullFileWrite: true,
  });
  assert.equal(assertionlessFull.blocked, true);

  const assertionlessPartialEdit = checkHardBlocks({
    content: '[Test] public void T() { var w = new Wallet(10); w.Pay(5); }',
    isFullFileWrite: false,
  });
  assert.equal(assertionlessPartialEdit.blocked, false);
});

test('checkHardBlocks_CleanTest_AllowsWrite', () => {
  const cleanCs = `
    [TestCase(50_000, 20_000, 30_000)]
    [TestCase(50_000, 50_000, 0)]
    public void Pay_ValidAmount_ReducesBalance(decimal initial, decimal amount, decimal expected)
    {
        var wallet = new CampusWallet(initial);
        wallet.Pay(amount);
        Assert.That(wallet.Balance, Is.EqualTo(expected));
    }
  `;
  const res = checkHardBlocks({ content: cleanCs, isFullFileWrite: true });
  assert.equal(res.blocked, false);
  assert.deepEqual(res.reasons, []);
});

test('analyzeSoftSmells_SmellyCSharpTest_FlagsExpectedCodes', () => {
  const smellyCs = `
    [TestFixture]
    public class BadTests
    {
        [Test]
        public void RunAll()
        {
            var m1 = new Mock<IA>();
            var m2 = new Mock<IB>();
            var m3 = new Mock<IC>();
            var m4 = new Mock<ID>();
            var now = DateTime.Now;
            for (int i = 0; i < 3; i++) { }
            Assert.AreEqual(5, i + now.Second);
            m1.Verify(x => x.Do(), Times.Once);
        }
    }
  `;
  const codes = analyzeSoftSmells({ filePath: 'BadTests.cs', content: smellyCs }).map((w) => w.code);
  assert.ok(codes.includes('CONTROL_FLOW_IN_TEST'));
  assert.ok(codes.includes('OVERMOCKING_RISK'));
  assert.ok(codes.includes('HIDDEN_NON_DETERMINISM'));
  assert.ok(codes.includes('CLASSIC_NUNIT_ASSERT'));
});

test('analyzeSoftSmells_CleanCSharpTest_ProducesZeroWarnings', () => {
  const cleanCs = `
    [TestFixture]
    public class WalletTests
    {
        [TestCase(50_000, 20_000, 30_000)]
        public void Pay_ValidAmount_ReducesBalance(decimal initial, decimal amount, decimal expected)
        {
            var wallet = new Wallet(initial);
            wallet.Pay(amount);
            Assert.That(wallet.Balance, Is.EqualTo(expected));
        }

        [TestCase(0)]
        [TestCase(-1)]
        public void Pay_InvalidAmount_ThrowsAndPreservesBalance(decimal amount)
        {
            var wallet = new Wallet(50_000);
            Assert.Throws<ArgumentOutOfRangeException>(() => wallet.Pay(amount));
            Assert.That(wallet.Balance, Is.EqualTo(50_000));
        }
    }
  `;
  const smells = analyzeSoftSmells({ filePath: 'WalletTests.cs', content: cleanCs });
  assert.deepEqual(smells, []);
});

test('analyzeSoftSmells_WeakOnlyAssertions_FlagsWarning', () => {
  const weakJs = `
    test('returns invalid input safely', () => {
      const res = parse('bad');
      expect(res).toBeDefined();
    });
  `;
  const codes = analyzeSoftSmells({ filePath: 'parse.test.js', content: weakJs }).map((w) => w.code);
  assert.ok(codes.includes('WEAK_ONLY_ASSERTIONS'));
});

test('analyzeSoftSmells_GoTableDrivenTest_AllowsIdiomaticRangeLoop', () => {
  const goTest = `
    func TestAdd(t *testing.T) {
      cases := []struct{ a, b, want int }{{1, 2, 3}, {0, 0, 0}}
      for _, tc := range cases {
        if got := Add(tc.a, tc.b); got != tc.want {
          t.Fatalf("got %d want %d", got, tc.want)
        }
      }
      if err := Validate(-1); err != nil {
        t.Log("rejected invalid")
      }
    }
  `;
  const smells = analyzeSoftSmells({ filePath: 'calc_test.go', content: goTest });
  assert.deepEqual(smells, []);
});

test('preToolUseHook_DeniesTautologyAndAllowsCleanAndNonTest', () => {
  const denyRes = runHook('hooks/pre_test_write_guard.mjs', {
    toolCall: {
      name: 'write_file',
      args: {
        Path: 'C:/repo/WalletTests.cs',
        Content: '[Test] public void T() { Assert.That(x, Is.EqualTo(x)); }',
      },
    },
  });
  assert.equal(denyRes.decision, 'deny');
  assert.match(denyRes.reason, /Reflexive tautology/i);

  const allowClean = runHook('hooks/pre_test_write_guard.mjs', {
    toolCall: {
      name: 'write_file',
      args: {
        Path: 'C:/repo/WalletTests.cs',
        Content: '[Test] public void T() { Assert.That(wallet.Balance, Is.EqualTo(30)); }',
      },
    },
  });
  assert.equal(allowClean.decision, 'allow');

  const allowNonTest = runHook('hooks/pre_test_write_guard.mjs', {
    toolCall: {
      name: 'write_file',
      args: {
        Path: 'C:/repo/README.md',
        Content: 'Assert.That(x, Is.EqualTo(x))',
      },
    },
  });
  assert.equal(allowNonTest.decision, 'allow');
});

test('lifecycleHooks_TrackCoachDebounceAndGateStop', () => {
  const tmpDir = makeTempDir();
  const testFilePath = path.join(tmpDir, 'OrderTests.cs');
  fs.writeFileSync(
    testFilePath,
    `[Test] public void Ok() { Assert.AreEqual(5, calc.Add(2, 3)); }`,
    'utf8',
  );

  const common = {
    conversationId: 'conv-1',
    artifactDirectoryPath: tmpDir,
  };

  // 1. PostToolUse records modified test file and queues warnings, returns {}
  const postEdit = runHook('hooks/post_tool_tracker.mjs', {
    ...common,
    toolCall: { name: 'write_file', args: { Path: testFilePath } },
  });
  assert.deepEqual(postEdit, {});

  // 2. PreInvocation injects warning once, then debounces
  const firstCoach = runHook('hooks/pre_invocation_coach.mjs', {
    ...common,
    invocationNum: 0,
  });
  assert.equal(firstCoach.injectSteps.length, 1);
  assert.match(firstCoach.injectSteps[0].systemMessage.systemMessage, /CLASSIC_NUNIT_ASSERT/);
  assert.equal(firstCoach.terminationBehavior, '');

  const secondCoach = runHook('hooks/pre_invocation_coach.mjs', {
    ...common,
    invocationNum: 1,
  });
  assert.deepEqual(secondCoach, { injectSteps: [], terminationBehavior: '' });

  // 3. Stop gate asks to continue when tests have not run yet
  const stopUnrun = runHook('hooks/stop_verification_gate.mjs', {
    ...common,
    terminationReason: 'NO_TOOL_CALL',
    continuationActive: false,
  });
  assert.equal(stopUnrun.decision, 'continue');

  // 4. Stop gate does not loop when continuationActive is true
  const stopLoopGuard = runHook('hooks/stop_verification_gate.mjs', {
    ...common,
    terminationReason: 'NO_TOOL_CALL',
    continuationActive: true,
  });
  assert.equal(stopLoopGuard.decision, 'allow');

  // 5. PostToolUse records passing test command -> Stop allows
  const postRun = runHook('hooks/post_tool_tracker.mjs', {
    ...common,
    toolCall: { name: 'run_command', args: { CommandLine: 'dotnet test' } },
  });
  assert.deepEqual(postRun, {});

  const stopAfterPass = runHook('hooks/stop_verification_gate.mjs', {
    ...common,
    terminationReason: 'NO_TOOL_CALL',
    continuationActive: false,
  });
  assert.equal(stopAfterPass.decision, 'allow');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('manifests_ParseCleanlyAndRespectSchema', () => {
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugin.json'), 'utf8'));
  const allowedKeys = new Set([
    'name', 'description', 'logo', 'suggestedPrompts', 'displayName',
    'version', 'author', 'homepage', 'repository', 'disabled',
  ]);
  assert.equal(plugin.name, 'effective-software-testing');
  assert.equal(Object.keys(plugin).every((k) => allowedKeys.has(k)), true);

  const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks.json'), 'utf8'));
  const group = hooks['effective-software-testing-guards'];
  assert.ok(group.PreToolUse && group.PostToolUse && group.PreInvocation && group.Stop);

  const rulesSize = fs.statSync(path.join(ROOT, 'rules', 'AGENTS.md')).size;
  assert.ok(rulesSize > 0 && rulesSize < 24000);
});
