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
  const lastLine = right.split(/\r\n|\r|\n/).length;
  for (const marker of markers) {
    const expected = lineNumbers(right, marker);
    assert.ok(expected.length, `Missing fixture marker ${marker}`);
    // The exporter may append notes after the entire right-hand document.
    assert.deepEqual(lineNumbers(result, marker).filter(n => n <= lastLine), expected, marker);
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
