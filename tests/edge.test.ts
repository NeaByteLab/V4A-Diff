import { assertEquals, assertThrows } from '@std/assert'
import V4A from '@neabyte/v4a-diff'

Deno.test('V4A.apply - CRLF inside diff normalizes', () => {
  const applyResult = V4A.apply('a\nb', '@@\r\n a\r\n-b\r\n+B')
  assertEquals(applyResult.text, 'a\nB')
})

Deno.test('V4A.apply - add before delete normalizes to delete then add', () => {
  const applyResult = V4A.apply('a\nb\nc', '@@\n a\n+INS\n-b\n c')
  assertEquals(applyResult.text, 'a\nINS\nc')
  assertEquals(applyResult.diff.map((line) => [line.type, line.value]), [
    ['equal', 'a'],
    ['delete', 'b'],
    ['add', 'INS'],
    ['equal', 'c']
  ])
})

Deno.test('V4A.apply - add blank line', () => {
  const applyResult = V4A.apply('a\nb', '@@\n a\n+\n b')
  assertEquals(applyResult.text, 'a\n\nb')
})

Deno.test('V4A.apply - added content with combining mark preserved verbatim', () => {
  const decomposed = 'e\u0301'
  assertEquals(V4A.apply('x', `@@\n-x\n+${decomposed}`).text, decomposed)
})

Deno.test('V4A.apply - added line preserves leading space', () => {
  const applyResult = V4A.apply('a\nb', '@@\n a\n+ indented\n b')
  assertEquals(applyResult.text, 'a\n indented\nb')
})

Deno.test('V4A.apply - all mapped dash variants normalize', () => {
  for (
    const dash of ['\u2010', '\u2011', '\u2012', '\u2013', '\u2014', '\u2015', '\u2212', '\uFF0D']
  ) {
    assertEquals(V4A.apply(`a${dash}b`, '@@\n-a-b\n+ok').text, 'ok')
  }
})

Deno.test('V4A.apply - all mapped double quote variants normalize', () => {
  for (const quote of ['\u201c', '\u201d', '\u201e', '\u201f', '\uFF02']) {
    assertEquals(V4A.apply(`x${quote}y`, '@@\n-x"y\n+ok').text, 'ok')
  }
})

Deno.test('V4A.apply - all mapped single quote variants normalize', () => {
  for (const quote of ['\u2018', '\u2019', '\u201a', '\u201b', '\u02BC', '\uFF07']) {
    assertEquals(V4A.apply(`x${quote}y`, "@@\n-x'y\n+ok").text, 'ok')
  }
})

Deno.test('V4A.apply - all mapped space variants normalize', () => {
  const spaces = [
    '\u00a0',
    '\u2002',
    '\u2003',
    '\u2004',
    '\u2005',
    '\u2006',
    '\u2007',
    '\u2008',
    '\u2009',
    '\u200a',
    '\u202f',
    '\u205f',
    '\u3000'
  ]
  for (const space of spaces) {
    assertEquals(V4A.apply(`a${space}b`, '@@\n-a b\n+ok').text, 'ok')
  }
})

Deno.test('V4A.apply - ambiguous anchor matching multiple lines throws', () => {
  const source = 'const tips = x()\ndoA()\nconst tips = x()\ndoB()'
  assertThrows(
    () => V4A.apply(source, '@@ const tips = x()\n-const tips = x()\n+const tips = x().sort()'),
    SyntaxError,
    'ambiguous anchor'
  )
})

Deno.test('V4A.apply - anchor resolves through unicode normalization', () => {
  const applyResult = V4A.apply(
    'call(\u201carg\u201d)\nx',
    '@@ call("arg")\n call("arg")\n-x\n+X'
  )
  assertEquals(applyResult.text, 'call(\u201carg\u201d)\nX')
})

Deno.test('V4A.apply - anchor then trailing context', () => {
  const applyResult = V4A.apply(
    'h1\nh2\nfoo\nbar\nbaz',
    '@@ foo\n foo\n-bar\n+BAR\n baz'
  )
  assertEquals(applyResult.text, 'h1\nh2\nfoo\nBAR\nbaz')
})

Deno.test('V4A.apply - anchor with no hunk body throws', () => {
  assertThrows(() => V4A.apply('a\nb', '@@ a'))
})

Deno.test('V4A.apply - anchor with trailing whitespace only is treated as bare', () => {
  const applyResult = V4A.apply('x\ny', '@@   \n x\n-y\n+Y')
  assertEquals(applyResult.text, 'x\nY')
})

Deno.test('V4A.apply - anchors are forward only and re-anchoring backward throws', () => {
  assertThrows(() => V4A.apply('x\n1\ny\n2\nz', '@@ x\n x\n-1\n+A\n y\n@@ y\n y\n-2\n+B\n z'))
})

Deno.test('V4A.apply - bare triple star marker is rejected', () => {
  assertThrows(() => V4A.apply('a\nb', '@@\n a\n-b\n+B\n***'))
})

Deno.test('V4A.apply - bare triple star mid-patch with trailing content throws', () => {
  assertThrows(
    () => V4A.apply('a\nb\nc', '@@\n a\n-b\n+B\n***\n c'),
    SyntaxError,
    'unexpected line'
  )
})

Deno.test('V4A.apply - blank context line matches', () => {
  const applyResult = V4A.apply('a\n\nb', '@@\n a\n \n-b\n+B')
  assertEquals(applyResult.text, 'a\n\nB')
})

Deno.test('V4A.apply - bulk add then bulk delete in one hunk', () => {
  const applyResult = V4A.apply('a\nb\nc\nd', '@@\n a\n+1\n+2\n+3\n-b\n-c\n-d')
  assertEquals(applyResult.text, 'a\n1\n2\n3')
})

Deno.test('V4A.apply - carriage return only is a single line', () => {
  const applyResult = V4A.apply('a\rb', '@@\n-a\rb\n+X')
  assertEquals(applyResult.text, 'X')
})

Deno.test('V4A.apply - collapses internal whitespace run', () => {
  const applyResult = V4A.apply('a    b\nc', '@@\n-a b\n+ab\n c')
  assertEquals(applyResult.text, 'ab\nc')
})

Deno.test('V4A.apply - context collapses internal whitespace run', () => {
  const applyResult = V4A.apply('foo(  a,  b )\ntail', '@@\n foo( a, b )\n-tail\n+TAIL')
  assertEquals(applyResult.text, 'foo(  a,  b )\nTAIL')
})

Deno.test('V4A.apply - context containing at-at is treated as content', () => {
  const applyResult = V4A.apply('@@ real\nx', '@@\n @@ real\n-x\n+X')
  assertEquals(applyResult.text, '@@ real\nX')
})

Deno.test('V4A.apply - context longer than file throws', () => {
  assertThrows(() => V4A.apply('a', '@@\n a\n b\n c\n-x\n+y'))
})

Deno.test('V4A.apply - context on empty source throws', () => {
  assertThrows(() => V4A.apply('', '@@\n a', 'update'))
})

Deno.test('V4A.apply - context resembling a marker is protected by space prefix', () => {
  const applyResult = V4A.apply('*** not a marker\ntail', '@@\n *** not a marker\n-tail\n+TAIL')
  assertEquals(applyResult.text, '*** not a marker\nTAIL')
})

Deno.test('V4A.apply - context resolves through full trim', () => {
  const applyResult = V4A.apply('  padded  \ntail', '@@\n-  padded  \n+clean\n  tail  ')
  assertEquals(applyResult.text, 'clean\ntail')
})

Deno.test('V4A.apply - create handles CRLF in diff', () => {
  const applyResult = V4A.apply('', '+a\r\n+b\r\n+c', 'create')
  assertEquals(applyResult.text, 'a\nb\nc')
})

Deno.test('V4A.apply - create keeps marker-like content literal', () => {
  const applyResult = V4A.apply('', '+*** Begin Patch\n+content', 'create')
  assertEquals(applyResult.text, '*** Begin Patch\ncontent')
})

Deno.test('V4A.apply - create preserves trailing blank lines', () => {
  assertEquals(V4A.apply('', '+a\n+\n+', 'create').text, 'a\n\n')
})

Deno.test('V4A.apply - create rejects bare anchor line', () => {
  assertThrows(() => V4A.apply('', '@@\n+x', 'create'), SyntaxError, "expected '+' prefix")
})

Deno.test('V4A.apply - create rejects non plus prefix line', () => {
  assertThrows(() => V4A.apply('', '+ok\n-bad', 'create'))
})

Deno.test('V4A.apply - create rejects space-prefixed context line', () => {
  assertThrows(() => V4A.apply('', '+ok\n bad', 'create'), SyntaxError, "expected '+' prefix")
})

Deno.test('V4A.apply - curly apostrophe anchor normalizes', () => {
  const applyResult = V4A.apply('it\u2019s here', "@@\n-it's here\n+it is here")
  assertEquals(applyResult.text, 'it is here')
})

Deno.test('V4A.apply - delete blank line', () => {
  const applyResult = V4A.apply('a\n\nb', '@@\n a\n-\n b')
  assertEquals(applyResult.text, 'a\nb')
})

Deno.test('V4A.apply - delete content mismatch throws', () => {
  assertThrows(() => V4A.apply('actual line\nnext', '@@\n-wrong line\n+new\n next'))
})

Deno.test('V4A.apply - delete content starting with plus prefix', () => {
  const applyResult = V4A.apply('+special\ntail', '@@\n-+special\n+normal\n tail')
  assertEquals(applyResult.text, 'normal\ntail')
})

Deno.test('V4A.apply - delete content starting with single at sign', () => {
  const applyResult = V4A.apply('@decorator\ntail', '@@\n-@decorator\n+@new\n tail')
  assertEquals(applyResult.text, '@new\ntail')
})

Deno.test('V4A.apply - delete every line via end of file marker', () => {
  const applyResult = V4A.apply('a\nb\nc', '@@\n-a\n-b\n-c\n*** End of File')
  assertEquals(applyResult.text, '')
})

Deno.test('V4A.apply - delete mode ignores malformed diff text', () => {
  const applyResult = V4A.apply('a\nb', 'GARBAGE\n???not a patch', 'delete')
  assertEquals(applyResult.text, '')
  assertEquals(applyResult.diff.length, 2)
})

Deno.test('V4A.apply - delete mode normalizes CRLF source', () => {
  const applyResult = V4A.apply('a\r\nb\r\nc', 'ignored', 'delete')
  assertEquals(applyResult.diff.length, 3)
  assertEquals(applyResult.source, 'a\nb\nc')
})

Deno.test('V4A.apply - delete mode on empty string source', () => {
  const applyResult = V4A.apply('', '', 'delete')
  assertEquals(applyResult.text, '')
  assertEquals(applyResult.diff.length, 1)
})

Deno.test('V4A.apply - delete only line yields empty regardless of replacement form', () => {
  assertEquals(V4A.apply('gone', '@@\n-gone\n+').text, '')
  assertEquals(V4A.apply('gone', '@@\n-gone').text, '')
})

Deno.test('V4A.apply - ellipsis anchor normalizes', () => {
  const applyResult = V4A.apply('wait\u2026', '@@\n-wait...\n+done')
  assertEquals(applyResult.text, 'done')
})

Deno.test('V4A.apply - em dash anchor normalizes', () => {
  const applyResult = V4A.apply('a\u2014b', '@@\n-a-b\n+ab')
  assertEquals(applyResult.text, 'ab')
})

Deno.test('V4A.apply - empty anchor with prefix fallback resolves', () => {
  const applyResult = V4A.apply('real line\nx', '@@ \n real line\n-x\n+X')
  assertEquals(applyResult.text, 'real line\nX')
})

Deno.test('V4A.apply - empty create yields empty text and empty diff', () => {
  const applyResult = V4A.apply('', '', 'create')
  assertEquals(applyResult.text, '')
  assertEquals(applyResult.diff, [])
})

Deno.test('V4A.apply - empty diff is identity', () => {
  const applyResult = V4A.apply('a\nb', '', 'update')
  assertEquals(applyResult.text, 'a\nb')
})

Deno.test('V4A.apply - empty section between anchors throws', () => {
  assertThrows(() => V4A.apply('a\nb', '@@ a\n@@ b\n b'))
})

Deno.test('V4A.apply - en dash figure dash and minus sign normalize', () => {
  assertEquals(V4A.apply('a\u2013b', '@@\n-a-b\n+ok').text, 'ok')
  assertEquals(V4A.apply('a\u2012b', '@@\n-a-b\n+ok').text, 'ok')
  assertEquals(V4A.apply('a\u2212b', '@@\n-a-b\n+ok').text, 'ok')
})

Deno.test('V4A.apply - end of file context longer than file throws', () => {
  assertThrows(() => V4A.apply('a', '@@\n a\n b\n c\n*** End of File'))
})

Deno.test('V4A.apply - end of file context normalizes unicode', () => {
  const applyResult = V4A.apply('line \u201cq\u201d', '@@\n-line "q"\n+done\n*** End of File')
  assertEquals(applyResult.text, 'done')
})

Deno.test('V4A.apply - end of file exact tail match appends', () => {
  const applyResult = V4A.apply('a\nb\nc', '@@\n b\n c\n+d\n*** End of File')
  assertEquals(applyResult.text, 'a\nb\nc\nd')
})

Deno.test('V4A.apply - end of file falls back to middle match', () => {
  const applyResult = V4A.apply('target\nafter\nmore', '@@\n-target\n+TARGET\n*** End of File')
  assertEquals(applyResult.text, 'TARGET\nafter\nmore')
})

Deno.test('V4A.apply - end of file marker anchors to tail', () => {
  const applyResult = V4A.apply('a\nb\nc', '@@\n b\n-c\n+C\n*** End of File')
  assertEquals(applyResult.text, 'a\nb\nC')
})

Deno.test('V4A.apply - end of file section falls back to earlier match', () => {
  const applyResult = V4A.apply('mid\nlast', '@@\n-mid\n+MID\n*** End of File')
  assertEquals(applyResult.text, 'MID\nlast')
})

Deno.test('V4A.apply - end patch terminator after hunk', () => {
  const applyResult = V4A.apply('a\nb', '@@\n a\n-b\n+B\n*** End Patch')
  assertEquals(applyResult.text, 'a\nB')
})

Deno.test('V4A.apply - forward anchor across hunks resolves', () => {
  const applyResult = V4A.apply('x\n1\ny\n2\nz', '@@ x\n x\n-1\n+A\n y\n@@ 2\n 2\n-z\n+B')
  assertEquals(applyResult.text, 'x\nA\ny\n2\nB')
})

Deno.test('V4A.apply - forward re-anchoring across hunks', () => {
  const source = 'aaa\nx\nbbb\ny\nccc\nz'
  const applyResult = V4A.apply(source, '@@ aaa\n aaa\n-x\n+X\n@@ ccc\n ccc\n-z\n+Z')
  assertEquals(applyResult.text, 'aaa\nX\nbbb\ny\nccc\nZ')
})

Deno.test('V4A.apply - fullwidth quote normalizes', () => {
  const applyResult = V4A.apply('say \uFF02hi\uFF02', '@@\n-say "hi"\n+bye')
  assertEquals(applyResult.text, 'bye')
})

Deno.test('V4A.apply - large file edit preserves length and content', () => {
  const source = Array.from({ length: 10000 }, (_, i) => `row ${i}`).join('\n')
  const applyResult = V4A.apply(
    source,
    '@@ row 5000\n row 5000\n-row 5001\n+ROW 5001\n row 5002'
  )
  const lines = applyResult.text.split('\n')
  assertEquals(lines.length, 10000)
  assertEquals(lines[5001], 'ROW 5001')
})

Deno.test('V4A.apply - leading empty lines before bare anchor are stripped', () => {
  const applyResult = V4A.apply('a\nb', '\n\n@@\n a\n-b\n+B')
  assertEquals(applyResult.text, 'a\nB')
})

Deno.test('V4A.apply - leading empty lines before envelope are stripped', () => {
  const applyResult = V4A.apply('x', '\n\n*** Begin Patch\n@@\n-x\n+y\n*** End Patch')
  assertEquals(applyResult.text, 'y')
})

Deno.test('V4A.apply - matcher applies NFC normalization', () => {
  const precomposed = '\u00e9'
  const decomposed = 'e\u0301'
  const applyResult = V4A.apply(`${precomposed}\ntail`, `@@\n-${decomposed}\n+ok\n tail`)
  assertEquals(applyResult.text, 'ok\ntail')
})

Deno.test('V4A.apply - mixed CRLF and LF source', () => {
  const applyResult = V4A.apply('a\r\nb\nc', '@@\n a\n-b\n+B\n c')
  assertEquals(applyResult.text, 'a\nB\nc')
})

Deno.test('V4A.apply - mixed add and delete line number metadata', () => {
  const applyResult = V4A.apply('a\nb\nc\nd', '@@\n a\n-b\n+B1\n+B2\n c\n-d')
  assertEquals(applyResult.text, 'a\nB1\nB2\nc')
  assertEquals(
    applyResult.diff.map((line) => [line.type, line.oldLine, line.newLine]),
    [
      ['equal', 1, 1],
      ['delete', 2, null],
      ['add', null, 2],
      ['add', null, 3],
      ['equal', 3, 4],
      ['delete', 4, null]
    ]
  )
})

Deno.test('V4A.apply - move mode with end of file edit', () => {
  const applyResult = V4A.apply(
    'a\nb\nc',
    '*** Move to: /x\n@@\n b\n-c\n+C\n*** End of File',
    'move'
  )
  assertEquals(applyResult.text, 'a\nb\nC')
})

Deno.test('V4A.apply - move within begin end patch envelope', () => {
  const applyResult = V4A.apply(
    'a\nb',
    '*** Begin Patch\n*** Move to: /new\n@@\n a\n-b\n+B\n*** End Patch',
    'move'
  )
  assertEquals(applyResult.text, 'a\nB')
})

Deno.test('V4A.apply - non breaking space anchor normalizes', () => {
  const applyResult = V4A.apply('a\u00a0b', '@@\n-a b\n+ab')
  assertEquals(applyResult.text, 'ab')
})

Deno.test('V4A.apply - non-string source throws TypeError', () => {
  assertThrows(
    () => V4A.apply(123 as unknown as string, '@@\n-x\n+y'),
    TypeError
  )
})

Deno.test('V4A.apply - nonexistent anchor is ignored when context still matches', () => {
  const applyResult = V4A.apply('a\nb\nc', '@@ NONEXISTENT\n a\n-b\n+B\n c')
  assertEquals(applyResult.text, 'a\nB\nc')
})

Deno.test('V4A.apply - nonexistent anchor with unmatched context throws', () => {
  assertThrows(
    () => V4A.apply('a\nb\nc', '@@ NONEXISTENT\n zzz\n-b\n+B'),
    SyntaxError,
    'unmatched context'
  )
})

Deno.test('V4A.apply - null diff is identity', () => {
  const applyResult = V4A.apply('x', null as unknown as string, 'update')
  assertEquals(applyResult.text, 'x')
})

Deno.test('V4A.apply - null source coerces then add preserves empty line', () => {
  const applyResult = V4A.apply(null as unknown as string, '@@\n+HEAD', 'update')
  assertEquals(applyResult.text, 'HEAD\n')
})

Deno.test('V4A.apply - object source throws TypeError', () => {
  assertThrows(
    () => V4A.apply({} as unknown as string, '@@\n-x\n+y'),
    TypeError
  )
})

Deno.test('V4A.apply - prefix anchor fallback on longer line', () => {
  const applyResult = V4A.apply(
    'const foobar = 1',
    '@@ const foo\n-const foobar = 1\n+const foobar = 2'
  )
  assertEquals(applyResult.text, 'const foobar = 2')
})

Deno.test('V4A.apply - prefix anchor fallback resolves', () => {
  const applyResult = V4A.apply(
    'function longName() {}',
    '@@ function long\n-function longName() {}\n+function shortName() {}'
  )
  assertEquals(applyResult.text, 'function shortName() {}')
})

Deno.test('V4A.apply - repeated block edits only the first', () => {
  const source = 'START\nval = 1\nEND\nSTART\nval = 1\nEND'
  const applyResult = V4A.apply(source, '@@\n START\n-val = 1\n+val = 2\n END')
  assertEquals(applyResult.text, 'START\nval = 2\nEND\nSTART\nval = 1\nEND')
})

Deno.test('V4A.apply - repeated key block anchored to second occurrence', () => {
  const source = 'top\nkey: 1\nmid\nkey: 1\nbot'
  const applyResult = V4A.apply(source, '@@ mid\n mid\n-key: 1\n+key: 2\n bot')
  assertEquals(applyResult.text, 'top\nkey: 1\nmid\nkey: 2\nbot')
})

Deno.test('V4A.apply - source string is not mutated across applies', () => {
  const original = 'a\nb\nc'
  V4A.apply(original, '@@\n a\n-b\n+B\n c')
  V4A.apply(original, '@@\n a\n-b\n+X\n c')
  assertEquals(original, 'a\nb\nc')
})

Deno.test('V4A.apply - tab vs space indent fuzz matches', () => {
  const applyResult = V4A.apply('\tindented\nnext', '@@\n-\tindented\n+  indented\n next')
  assertEquals(applyResult.text, '  indented\nnext')
})

Deno.test('V4A.apply - trailing CRLF in diff is handled', () => {
  const applyResult = V4A.apply('a', '@@\n-a\n+b\r\n')
  assertEquals(applyResult.text, 'b')
})

Deno.test('V4A.apply - trailing newline in source is preserved', () => {
  const applyResult = V4A.apply('a\nb\n', '@@\n a\n-b\n+B\n \n')
  assertEquals(applyResult.text, 'a\nB\n')
})

Deno.test('V4A.apply - two change groups split chunks with correct line numbers', () => {
  const applyResult = V4A.apply('1\n2\n3\n4\n5', '@@\n 1\n-2\n+X\n 3\n-4\n+Y\n 5')
  assertEquals(applyResult.text, '1\nX\n3\nY\n5')
  assertEquals(
    applyResult.diff.map((line) => [line.type, line.oldLine, line.newLine]),
    [
      ['equal', 1, 1],
      ['delete', 2, null],
      ['add', null, 2],
      ['equal', 3, 3],
      ['delete', 4, null],
      ['add', null, 4],
      ['equal', 5, 5]
    ]
  )
})

Deno.test('V4A.apply - undefined source and undefined diff yield empty single equal line', () => {
  const applyResult = V4A.apply(
    undefined as unknown as string,
    undefined as unknown as string,
    'update'
  )
  assertEquals(applyResult.text, '')
  assertEquals(applyResult.source, '')
  assertEquals(applyResult.diff.length, 1)
  assertEquals(applyResult.diff[0]!.type, 'equal')
})

Deno.test('V4A.apply - unequal delete add counts one delete two add', () => {
  const applyResult = V4A.apply('x\nz', '@@\n-x\n+M\n+N\n z')
  assertEquals(applyResult.text, 'M\nN\nz')
})

Deno.test('V4A.apply - unequal delete add counts two delete one add', () => {
  const applyResult = V4A.apply('x\ny\nz', '@@\n-x\n-y\n+M\n z')
  assertEquals(applyResult.text, 'M\nz')
})

Deno.test('V4A.apply - unicode in added content is preserved verbatim', () => {
  const applyResult = V4A.apply('plain', '@@\n-plain\n+smart \u201cquote\u201d')
  assertEquals(applyResult.text, 'smart \u201cquote\u201d')
})

Deno.test('V4A.apply - unknown line prefix throws', () => {
  assertThrows(() => V4A.apply('a', '@@\n a\n?weird'))
})

Deno.test('V4A.apply - unknown triple star marker inside hunk throws', () => {
  assertThrows(
    () => V4A.apply('a\nb', '@@\n a\n-b\n+B\n*** Unknown Marker'),
    SyntaxError
  )
})

Deno.test('V4A.apply - unknown triple star marker mid hunk throws', () => {
  assertThrows(() => V4A.apply('a\nb\nc', '@@\n a\n*** Bogus\n-b\n+B'), SyntaxError)
})

Deno.test('V4A.apply - unmapped unicode does not normalize', () => {
  assertThrows(() => V4A.apply('a\u2016b\nx', '@@\n-a|b\n+ok\n x'))
})

Deno.test('V4A.apply - unmatched context is a SyntaxError', () => {
  assertThrows(() => V4A.apply('a', '@@\n zzz\n-a'), SyntaxError)
})

Deno.test('V4A.apply - unmatched context throws', () => {
  assertThrows(() => V4A.apply('a\nb', '@@\n zzz\n-b\n+B'))
})

Deno.test('V4A.apply - update source field is CRLF normalized', () => {
  assertEquals(V4A.apply('a\r\nb', '@@\n a\n-b\n+B').source, 'a\nb')
})

Deno.test('V4A.refine - astral plane emoji splits at grapheme boundary', () => {
  const refined = V4A.refine(
    V4A.apply('go \uD83D\uDE00 now', '@@\n-go \uD83D\uDE00 now\n+go \uD83D\uDE04 now').diff
  )
  assertEquals(refined[0]!.segments, [
    { type: 'equal', value: 'go ' },
    { type: 'delete', value: '\uD83D\uDE00' },
    { type: 'equal', value: ' now' }
  ])
  assertEquals(refined[1]!.segments, [
    { type: 'equal', value: 'go ' },
    { type: 'add', value: '\uD83D\uDE04' },
    { type: 'equal', value: ' now' }
  ])
})

Deno.test('V4A.refine - combining mark treated as single grapheme', () => {
  const decomposed = 'e\u0301'
  const refined = V4A.refine(V4A.apply('cafe', `@@\n-cafe\n+caf${decomposed}`).diff)
  assertEquals(refined[1]!.segments, [
    { type: 'equal', value: 'caf' },
    { type: 'add', value: decomposed }
  ])
})

Deno.test('V4A.refine - emoji grapheme stays intact', () => {
  const refined = V4A.refine(V4A.apply('x="a"', '@@\n-x="a"\n+x="a\uD83D\uDC4D"').diff)
  assertEquals(refined[1]!.segments, [
    { type: 'equal', value: 'x="a' },
    { type: 'add', value: '\uD83D\uDC4D' },
    { type: 'equal', value: '"' }
  ])
})

Deno.test('V4A.refine - equal only diff is unchanged', () => {
  const equalOnly = V4A.apply('a\nb', '*** Move to: /x', 'move').diff
  assertEquals(V4A.refine(equalOnly), equalOnly)
})

Deno.test('V4A.refine - identical delete and add become all equal segments', () => {
  const refined = V4A.refine(V4A.apply('same', '@@\n-same\n+same').diff)
  assertEquals(refined[0]!.segments, [{ type: 'equal', value: 'same' }])
  assertEquals(refined[1]!.segments, [{ type: 'equal', value: 'same' }])
})

Deno.test('V4A.refine - lone add without paired delete has no segments', () => {
  const refined = V4A.refine(V4A.apply('a\nb\nc', '@@\n a\n+INS\n b\n-c\n+C').diff)
  const insLine = refined.find((line) => line.value === 'INS')
  assertEquals(insLine!.segments, undefined)
})

Deno.test('V4A.refine - long line trims shared prefix and suffix', () => {
  const longA = `${'x'.repeat(500)}A${'y'.repeat(500)}`
  const longB = `${'x'.repeat(500)}B${'y'.repeat(500)}`
  const refined = V4A.refine(V4A.apply(longA, `@@\n-${longA}\n+${longB}`).diff)
  assertEquals(refined[0]!.segments, [
    { type: 'equal', value: 'x'.repeat(500) },
    { type: 'delete', value: 'A' },
    { type: 'equal', value: 'y'.repeat(500) }
  ])
})

Deno.test('V4A.refine - multi pair uses common suffix', () => {
  const refined = V4A.refine(V4A.apply('a1\na2\na3', '@@\n-a1\n-a2\n-a3\n+b1\n+b2\n+b3').diff)
  assertEquals(refined[0]!.segments, [
    { type: 'delete', value: 'a' },
    { type: 'equal', value: '1' }
  ])
  assertEquals(refined[3]!.segments, [
    { type: 'add', value: 'b' },
    { type: 'equal', value: '1' }
  ])
})

Deno.test('V4A.refine - no common characters yields full delete and add segments', () => {
  const refined = V4A.refine(V4A.apply('xxx', '@@\n-xxx\n+yyy').diff)
  assertEquals(refined[0]!.segments, [{ type: 'delete', value: 'xxx' }])
  assertEquals(refined[1]!.segments, [{ type: 'add', value: 'yyy' }])
})

Deno.test('V4A.refine - refining twice equals refining once', () => {
  const once = V4A.refine(V4A.apply('hello world', '@@\n-hello world\n+hello there').diff)
  const twice = V4A.refine(once)
  assertEquals(twice, once)
})

Deno.test('V4A.refine - regional indicator flag emoji stays atomic', () => {
  const flag = '\uD83C\uDDEE\uD83C\uDDE9'
  const refined = V4A.refine(V4A.apply('country=x', `@@\n-country=x\n+country=${flag}`).diff)
  assertEquals(refined[1]!.segments, [
    { type: 'equal', value: 'country=' },
    { type: 'add', value: flag }
  ])
})

Deno.test('V4A.refine - unequal length pair detects trailing delete', () => {
  const refined = V4A.refine(V4A.apply('hello world', '@@\n-hello world\n+hello').diff)
  assertEquals(refined[0]!.segments, [
    { type: 'equal', value: 'hello' },
    { type: 'delete', value: ' world' }
  ])
  assertEquals(refined[1]!.segments, [{ type: 'equal', value: 'hello' }])
})

Deno.test('V4A.refine - unpaired extra delete passes through without segments', () => {
  const refined = V4A.refine(V4A.apply('x\ny\nz', '@@\n-x\n-y\n+M\n z').diff)
  assertEquals(refined[1]!.segments, undefined)
})

Deno.test('V4A.refine - zero width joiner family emoji stays atomic', () => {
  const family = '\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67'
  const refined = V4A.refine(V4A.apply('a', `@@\n-a\n+${family}`).diff)
  assertEquals(refined[1]!.segments, [{ type: 'add', value: family }])
})
