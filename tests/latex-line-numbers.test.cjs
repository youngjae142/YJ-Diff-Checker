const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { TextEncoder } = require('node:util');

const html = fs.readFileSync(path.join(__dirname, '..', 'diffchecker.html'), 'utf8');
const script = html.match(/<script[^>]*\bid="latex-diff-tools"[^>]*>([\s\S]*?)<\/script>/)[1];
const buildLatexDiff = vm.runInNewContext(script + '\nbuildLatexDiff', { TextEncoder });

function lineNumbers(source, marker) {
  return source.split(/\r\n|\r|\n/).flatMap((line, i) => line.includes(marker) ? [i + 1] : []);
}

function checkLines(left, right, markers) {
  const result = buildLatexDiff(left, right);
  for (const marker of markers) {
    const expected = lineNumbers(right, marker);
    assert.ok(expected.length, `Missing fixture marker ${marker}`);
    assert.deepEqual(lineNumbers(result, marker), expected, marker);
  }
  return result;
}

test('full document retains right preamble, body, and trailer positions after deletions', () => {
  const left = String.raw`\documentclass{article}
\usepackage{amsmath}
\begin{document}
OpeningMarker
RemovedOne
RemovedTwo
ClosingMarker
\end{document}`;
  const right = String.raw`% EngineMarker
\documentclass{article}
\begin{document}
OpeningMarker
ReplacementA
ReplacementB
ClosingMarker
\end{document}
% TrailerMarker`;
  const result = checkLines(left, right, ['EngineMarker', '\\documentclass', '\\begin{document}', 'OpeningMarker',
    'ReplacementA', 'ReplacementB', 'ClosingMarker', '\\end{document}', 'TrailerMarker']);
  assert.match(result, /RemovedOne/);
  assert.match(result, /RemovedTwo/);
  assert.equal(buildLatexDiff(right, right), right);
});

test('fragments keep comments, blank lines, repeated lines, and multiline formatting', () => {
  const left = 'Old starts.\n\\emph{lost\nwords}\nRepeatMarker\nDiscard me.\nRepeatMarker';
  const right = '% FirstMarker\n\n\\emph{HeadMarker\nTailMarker}\nRepeatMarker\nMiddleMarker\nRepeatMarker\n% LastMarker';
  for (const endOfLine of ['\n', '\r\n', '\r']) {
    checkLines(left.replaceAll('\n', endOfLine), right.replaceAll('\n', endOfLine),
      ['FirstMarker', 'HeadMarker', 'TailMarker', 'RepeatMarker', 'MiddleMarker', 'LastMarker']);
  }
});

test('right-hand math, verbatim, and following text retain physical lines', () => {
  const left = 'Old math $a^{x}$.\n\\begin{verbatim}\nOld code\n\\end{verbatim}\nFinalMarker';
  const right = 'New math $a^\n{9}$ with MathMarker.\n\\begin{verbatim}\nCodeMarker % literal\n\\end{verbatim}\nFinalMarker';
  checkLines(left, right, ['MathMarker', 'CodeMarker', '\\begin{verbatim}', '\\end{verbatim}', 'FinalMarker']);
});

test('a changed fragment keeps its engine directive on the first physical line', () => {
  const left = 'Old text here.\nEarlier text.';
  const right = '% !TeX program = xelatex\nSecondMarker\nThirdMarker';
  const result = checkLines(left, right, ['SecondMarker', 'ThirdMarker']);
  assert.ok(result.startsWith('% !TeX program = xelatex\n'));
  assert.equal(result.split('\n').length, right.split('\n').length);
});

function documentWith(body, eol = '\n') {
  return ['\\documentclass{article}', '\\begin{document}', body, '\\end{document}'].join(eol);
}

function resultBody(left, right, eol = '\n') {
  const result = buildLatexDiff(documentWith(left, eol), documentWith(right, eol));
  const begin = '\\begin{document}' + eol;
  const end = eol + '\\end{document}';
  assert.ok(result.endsWith(end));
  assert.ok(result.includes(begin));
  return result.slice(result.indexOf(begin) + begin.length, -end.length);
}

test('added inline formulas stay in the same phrase and each right source line gets its own markup', () => {
  for (const subscript of ['_', '\\_']) {
    for (const eol of ['\n', '\r\n', '\r']) {
      const added = String.raw`signed force errors $\varepsilon^F${subscript}{m,\xi}$ over all test force components $m$ and ensemble members $\xi$.`;
      const right = 'For each training condition, we pool the ' + added + eol + '  We denote the empirical distribution.';
      const expected = String.raw`\DiffCheckerDeleted{To assess}\DiffCheckerAdded{For each training condition, we pool} the \DiffCheckerDeleted{normality}\DiffCheckerAdded{${added}}` +
        eol + String.raw`  \DiffCheckerAdded{We denote the empirical distribution.}`;
      assert.equal(resultBody('To assess the normality', right, eol), expected);
    }
  }
});

test('spaces inside either inline math delimiter stay grouped on both sides of an edit', () => {
  const line = String.raw`Head alpha $a + b$ beta \(p + q\) gamma tail.`;
  for (const side of ['Added', 'Deleted']) {
    const inputs = side === 'Added' ? ['Head tail.', line] : [line, 'Head tail.'];
    assert.equal(resultBody(...inputs), String.raw`Head \DiffChecker${side}{alpha {$a + b$} beta {\(p + q\)} gamma} tail.`);
  }
  assert.equal(resultBody('Both $m$ old.', 'Both $m$ new.'), String.raw`Both $m$ \DiffCheckerDeleted{old}\DiffCheckerAdded{new}.`);
});

test('added text glyphs appear once each on their right source line and create no trailer', () => {
  const glyphs = String.raw`First \AA{}, second \AA{}, third \AA{}.`;
  assert.equal(resultBody('Unit', 'Unit ' + glyphs), String.raw`Unit \DiffCheckerAdded{${glyphs}}`);
});

test('an authored trailer stays verbatim even when deleted controls need source notes', () => {
  const left = documentWith(String.raw`Old \label{removed-label} text.`) + '\n% earlier trailer';
  const tail = '\r\n% author trailer\r\n';
  const right = documentWith(String.raw`New \AA{} text.`, '\r\n') + tail;
  const result = buildLatexDiff(left, right);
  assert.ok(result.endsWith('\\end{document}' + tail));
  assert.ok(result.includes('removed-label'));
  assert.equal(result.split(/\r\n|[\r\n]/).length, right.split(/\r\n|[\r\n]/).length);
});

test('unrelated formulas travel with the sentence while edits inside a shared formula stay local', () => {
  assert.equal(resultBody('the old $u$ structure', 'the entire $v$ phrase'),
    String.raw`the \DiffCheckerDeleted{old $u$ structure}\DiffCheckerAdded{entire $v$ phrase}`);
  assert.equal(resultBody('the model $x^2$ fits', 'the model $x^3$ fits'),
    String.raw`the model $x^{\DiffCheckerDeleted{2}\DiffCheckerAdded{3}}$ fits`);
  const result = resultBody('Old $u$ then $m$ previously.', 'New $m$ recently.');
  assert.ok(result.includes(String.raw`\DiffCheckerDeleted{Old $u$ then}\DiffCheckerAdded{New} $m$ `));
});

test('the entire export uses the same two change commands for text, references, and math', () => {
  const left = documentWith(String.raw`Old subject. Shared $x^2$. End.`);
  const right = documentWith(String.raw`New subject. Shared $x^3$. See \ref {fig:a} and \cite[see p. 2]{key}.
\begin{equation}
a + \frac{b}{c}
\end{equation}
End.`);
  const result = buildLatexDiff(left, right);
  assert.doesNotMatch(result, /\\DiffChecker(?:(?:Added|Deleted)Box|Math(?:Added|Deleted))\b/);
  const body = result.split('\\begin{document}')[1];
  assert.ok(body.includes(String.raw`\DiffCheckerDeleted{Old}\DiffCheckerAdded{New}`));
  assert.ok(body.includes(String.raw`$x^{\DiffCheckerDeleted{2}\DiffCheckerAdded{3}}$`));
  assert.ok(body.includes(String.raw`\DiffCheckerAdded{See {\ref {fig:a}} and {\cite[see p. 2]{key}}.}`));
  assert.ok(body.includes(String.raw`\begin{equation}
\DiffCheckerAdded{a + \frac{b}{c}}
\end{equation}`));
  assert.deepEqual(lineNumbers(result, 'frac{b}{c}'), lineNumbers(right, 'frac{b}{c}'));
});
