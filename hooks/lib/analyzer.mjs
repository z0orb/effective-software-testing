import path from 'node:path';

function lineOfIndex(text, index) {
  return text.slice(0, index).split('\n').length;
}

function stripStringsAndComments(content) {
  // Keep line breaks intact while blanking comments so regex checks stay accurate.
  return content
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/(^|\s)#.*$/gm, '$1');
}

function hasTestDeclaration(content) {
  return (
    /\[(?:Test|TestCase|Fact|Theory)\b/.test(content) ||
    /@Test\b|@ParameterizedTest\b/.test(content) ||
    /^\s*(?:async\s+)?def\s+test_\w+\s*\(/m.test(content) ||
    /^\s*func\s+Test\w*\s*\(/m.test(content) ||
    /\b(?:it|test)\s*\(\s*['"`]/.test(content) ||
    /#\[(?:tokio::)?test\]/.test(content)
  );
}

function hasAnyAssertionOrVerification(content) {
  return (
    /\b(?:Assert|ClassicAssert|assert|assert_\w+|assertEquals|assertTrue|assertFalse|assertThrows|assertAll|expect|should|require|Verify|Should|fail|t\.(?:Error|Errorf|Fatal|Fatalf|Fail|FailNow))\b/.test(content) ||
    /\bpytest\.raises\b/.test(content)
  );
}

function checkReflexiveAndConstantTautologies(cleaned) {
  const reasons = [];

  const constantPatterns = [
    { re: /\bAssert\.IsTrue\(\s*true\s*\)/, label: 'Assert.IsTrue(true)' },
    { re: /\bAssert\.IsFalse\(\s*false\s*\)/, label: 'Assert.IsFalse(false)' },
    { re: /\bAssert\.That\(\s*true\s*,\s*Is\.True\s*\)/, label: 'Assert.That(true, Is.True)' },
    { re: /\bAssert\.That\(\s*false\s*,\s*Is\.False\s*\)/, label: 'Assert.That(false, Is.False)' },
    { re: /\bexpect\(\s*true\s*\)\.to(?:Be|Equal|StrictEqual)\(\s*true\s*\)/, label: 'expect(true).toBe(true)' },
    { re: /\bexpect\(\s*false\s*\)\.to(?:Be|Equal|StrictEqual)\(\s*false\s*\)/, label: 'expect(false).toBe(false)' },
    { re: /\bexpect\(\s*(\d+|['"][^'"]*['"])\s*\)\.to(?:Be|Equal|StrictEqual)\(\s*\1\s*\)/, label: 'expect(<literal>).toBe(<same literal>)' },
    { re: /^\s*assert\s+True\s*(?:$|[#,])/m, label: 'assert True' },
    { re: /^\s*assert\s+(\d+|['"][^'"]*['"])\s*==\s*\1\s*(?:$|[#,])/m, label: 'assert <literal> == <same literal>' },
    { re: /\bAssert\.(?:AreEqual|That)\(\s*(\d+|['"][^'"]*['"])\s*,\s*(?:Is\.EqualTo\(\s*)?\1\s*\)?/, label: 'constant equality assertion' },
  ];

  for (const { re, label } of constantPatterns) {
    const match = cleaned.match(re);
    if (match) {
      reasons.push(`Constant tautology detected (${label}) at line ${lineOfIndex(cleaned, match.index)}. Assert behavior against an independent specification value.`);
      break;
    }
  }

  const reflexivePatterns = [
    { re: /\bAssert\.That\(\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*,\s*Is\.EqualTo\(\s*\1\s*\)\s*\)/, label: 'Assert.That(x, Is.EqualTo(x))' },
    { re: /\bAssert\.AreEqual\(\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*,\s*\1\s*\)/, label: 'Assert.AreEqual(x, x)' },
    { re: /\bassert(?:Equal|Equals|StrictEqual)\(\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*,\s*\1\s*\)/, label: 'assertEqual(x, x)' },
    { re: /\bexpect\(\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*\)\.to(?:Be|Equal|StrictEqual)\(\s*\1\s*\)/, label: 'expect(x).toBe(x)' },
    { re: /^\s*assert\s+([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)?)\s*==\s*\1\s*(?:$|[#,])/m, label: 'assert x == x' },
  ];

  for (const { re, label } of reflexivePatterns) {
    const match = cleaned.match(re);
    if (match) {
      reasons.push(`Reflexive tautology detected (${label}) at line ${lineOfIndex(cleaned, match.index)}. Comparing a value to itself never detects defects.`);
      break;
    }
  }

  return reasons;
}

function checkSilentCatches(cleaned) {
  const reasons = [];
  const emptyCatch = cleaned.match(/\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/);
  if (emptyCatch) {
    reasons.push(`Empty catch block swallows exceptions at line ${lineOfIndex(cleaned, emptyCatch.index)}. Assert the expected exception explicitly instead.`);
  }
  const bareExceptPass = cleaned.match(/^\s*except(?:\s+[^:\n]+)?:\s*\r?\n\s*pass\b/m);
  if (bareExceptPass) {
    reasons.push(`Silent 'except: pass' swallows exceptions at line ${lineOfIndex(cleaned, bareExceptPass.index)}. Use pytest.raises(...) instead.`);
  }
  return reasons;
}

export function checkHardBlocks({ content, isFullFileWrite = false }) {
  if (!content || typeof content !== 'string') {
    return { blocked: false, reasons: [] };
  }

  const cleaned = stripStringsAndComments(content);
  const reasons = [
    ...checkReflexiveAndConstantTautologies(cleaned),
    ...checkSilentCatches(cleaned),
  ];

  if (isFullFileWrite && hasTestDeclaration(content) && !hasAnyAssertionOrVerification(cleaned)) {
    reasons.push('Test file declares test cases but contains no assertions or verifications. Add exact specification-based assertions (or expected-error checks).');
  }

  return { blocked: reasons.length > 0, reasons };
}

export function analyzeSoftSmells({ filePath, content }) {
  if (!content || typeof content !== 'string') return [];

  const ext = path.extname(String(filePath || '')).toLowerCase();
  const cleaned = stripStringsAndComments(content);
  const warnings = [];

  // 1. Control flow inside tests
  const loopMatch = cleaned.match(/\b(?:for|while|switch)\s*\(/);
  const pyLoopMatch = ext === '.py' ? cleaned.match(/^\s*(?:for|while)\s+.+:\s*$/m) : null;
  const goLoopMatch = ext === '.go' ? cleaned.match(/\bfor\s+(?!\s*\{).+\{/) : null;
  const controlMatch = loopMatch || pyLoopMatch || (goLoopMatch && !/for\s+_\s*,\s*tc\s*:=\s*range\b/.test(goLoopMatch[0]) ? goLoopMatch : null);
  if (controlMatch) {
    warnings.push({
      code: 'CONTROL_FLOW_IN_TEST',
      line: lineOfIndex(cleaned, controlMatch.index),
      message: 'Control flow detected inside test code. Prefer parameterized test cases ([TestCase], @pytest.mark.parametrize, table-driven t.Run, test.each) so each case is independent and logic-free.',
    });
  }

  // 2. Weak-only assertions
  const hasWeakOnly =
    /\b(?:Is\.Not\.Null|IsNotNull|toBeDefined|toBeTruthy|is not None|DoesNotThrow|not\.toBeNull)\b/.test(content);
  const hasStrongAssert =
    /\b(?:Is\.EqualTo|Is\.True|Is\.False|Is\.Empty|Has\.Count|AreEqual|assertEqual|assertEquals|assertStrictEqual|deepStrictEqual|Throws|toBe|toEqual|toStrictEqual|toThrow|pytest\.raises|t\.Fatalf|t\.Errorf)\b/.test(content) ||
    /^\s*assert\s+.+\s*==\s*.+/m.test(cleaned);
  if (hasWeakOnly && !hasStrongAssert) {
    warnings.push({
      code: 'WEAK_ONLY_ASSERTIONS',
      line: 1,
      message: 'Test file appears to use only weak assertions (not-null / defined / no-throw). Assert exact post-conditions and expected values derived from the specification.',
    });
  }

  // 3. Overmocking / mixed verification risk
  const mockMatches = cleaned.match(/\b(?:new\s+Mock<|jest\.fn\(|vi\.fn\(|MagicMock\(|unittest\.mock\.patch|mockito\.mock|\bmock\()/g) || [];
  if (mockMatches.length >= 4) {
    warnings.push({
      code: 'OVERMOCKING_RISK',
      line: 1,
      message: `${mockMatches.length} mock declarations found in one test file. Prefer Dummy/Stub/Fake over Mocks, never mock internal helpers, and treat heavy mocking as a design-coupling signal.`,
    });
  }
  const hasBehaviorVerify = /\b(?:\.Verify\(|toHaveBeenCalled|assert_called|verify\()\b/.test(cleaned);
  const hasStateAssert = /\b(?:Assert\.That\(|assertEqual|assertEquals|assertStrictEqual|expect\([^)]*\)\.to(?:Be|Equal|StrictEqual))\b/.test(cleaned);
  if (hasBehaviorVerify && hasStateAssert) {
    warnings.push({
      code: 'MIXED_VERIFICATION',
      line: 1,
      message: 'File mixes state assertions and mock behavior verifications. Ensure individual tests do not mix state verification and behavior verification.',
    });
  }

  // 4. Hidden non-determinism
  const nonDetMatch = cleaned.match(/\b(?:DateTime\.Now|DateTime\.UtcNow|new\s+Random\(|Math\.random\(|time\.Now\(|datetime\.now\()/);
  if (nonDetMatch) {
    warnings.push({
      code: 'HIDDEN_NON_DETERMINISM',
      line: lineOfIndex(cleaned, nonDetMatch.index),
      message: 'Direct clock or randomness call detected in test file. Inject IClock / IRandom seams so tests stay deterministic and repeatable.',
    });
  }

  // 5. Classic NUnit assertions in C#
  if (ext === '.cs') {
    const classicMatch = cleaned.match(/\bAssert\.(?:AreEqual|IsTrue|IsFalse|IsNull|IsNotNull)\s*\(/);
    if (classicMatch) {
      warnings.push({
        code: 'CLASSIC_NUNIT_ASSERT',
        line: lineOfIndex(cleaned, classicMatch.index),
        message: 'Classic NUnit assertion detected. Prefer the NUnit 4 Constraint Model (Assert.That(actual, Is.EqualTo(expected))).',
      });
    }
  }

  // 6. Happy-path-only risk
  if (hasTestDeclaration(content)) {
    const hasNegativeCue = /\b(?:Throws|raises|Reject|Invalid|Error|Zero|Negative|Empty|Null|Boundary|Min|Max|Edge|Fail|NotPositive|OutOfRange)\b/i.test(content) || /err\s*!=\s*nil/.test(cleaned);
    if (!hasNegativeCue) {
      warnings.push({
        code: 'HAPPY_PATH_ONLY_RISK',
        line: 1,
        message: 'No invalid, boundary, or error-path test cues detected. Check EP/BVA (min-1, min, max, max+1) and failure contracts (exact error + unchanged state).',
      });
    }
  }

  return warnings.slice(0, 5);
}
