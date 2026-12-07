const { describe, test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const tmp = require('tmp')
const pandoc = require('pandoc-filter')
const filter = require('./filter')

describe('mermaid', () => {
  let savedEnv, argsFile

  beforeEach(() => {
    savedEnv = process.env
    argsFile = path.join(tmp.dirSync({ unsafeCleanup: true }).name, 'args.json')
    process.env = {
      ...Object.fromEntries(Object.entries(savedEnv).filter(([key]) => !key.startsWith('MERMAID_FILTER_'))),
      MERMAID_FILTER_CMD_MMDC: path.join(__dirname, 'fake-mmdc.js'),
      FAKE_MMDC_ARGS: argsFile
    }
  })

  afterEach(() => {
    process.env = savedEnv
  })

  function mmdcArgs () {
    return JSON.parse(fs.readFileSync(argsFile, 'utf8'))
  }

  function argAfter (flag) {
    const args = mmdcArgs()
    return args[args.indexOf(flag) + 1]
  }

  function imageOf (figure) {
    return figure.c[2][0].c[0]
  }

  test('returns null for non code block', () => {
    assert.equal(filter.mermaid('Paragraph', [], '', {}), null)
  })

  test('returns null if no mermaid class', () => {
    assert.equal(filter.mermaid('CodeBlock', [['id', ['other'], []], 'graph TD;\nA-->B;'], '', {}), null)
  })

  test('runs mmdc with the default options', () => {
    filter.mermaid('CodeBlock', [['id', ['mermaid'], []], 'x'])

    const args = mmdcArgs()
    assert.deepEqual(args, ['-s', '1', '-i', args[3], '-t', 'default', '-b', 'white', '-o', args[9]])
    assert.match(args[9], /\.svg$/)
  })

  test('returns the svg inline as RawBlock', () => {
    const block = filter.mermaid('CodeBlock', [['id', ['mermaid'], [['format', 'svg']]], 'x'])

    assert.deepEqual(block, pandoc.RawBlock('html', '<svg></svg>'))
  })

  test('passes width as --size', () => {
    filter.mermaid('CodeBlock', [['id', ['mermaid'], [['width', '600']]], 'x'])

    assert.equal(argAfter('--size'), '600')
  })

  test('rejects an invalid attribute value without running mmdc', () => {
    assert.throws(() => filter.mermaid('CodeBlock', [['id', ['mermaid'], [['theme', '-o /elsewhere']]], 'x']),
      /invalid value for attribute theme/)
    assert.equal(fs.existsSync(argsFile), false)
  })

  test('removes its temporary files', () => {
    filter.mermaid('CodeBlock', [['id', ['mermaid'], []], 'x'])

    assert.equal(fs.existsSync(argAfter('-i')), false)
    assert.equal(fs.existsSync(argAfter('-o')), false)
  })

  test('writes the image to MERMAID_FILTER_LOC before returning', () => {
    const loc = path.join(path.dirname(argsFile), 'img', 'child')
    process.env.MERMAID_FILTER_LOC = loc
    process.env.MERMAID_FILTER_FILENAME = 'diagram'

    const figure = filter.mermaid('CodeBlock', [['id', ['mermaid'], [['format', 'png']]], 'x'])

    const [, , [src]] = imageOf(figure).c
    assert.equal(src, path.join(loc, 'diagram.png'))
    assert.equal(fs.readFileSync(src, 'utf8'), 'image')
  })

  test('sets title as fig: if id starts with fig:', () => {
    const figure = filter.mermaid('CodeBlock', [['fig:someref', ['mermaid'], [['format', 'png']]], 'x'])

    assert.equal(figure.t, 'Figure')
    const [attr, alt, [src, title]] = imageOf(figure).c
    assert.deepEqual(attr, ['fig:someref', [], []])
    assert.deepEqual(alt, [pandoc.Str('')])
    assert.equal(src, 'data:image/png;base64,' + Buffer.from('image').toString('base64'))
    assert.equal(title, 'fig:')
  })

  test('sets alt from caption attribute', () => {
    const figure = filter.mermaid('CodeBlock', [['id', ['mermaid'], [['caption', 'a caption'], ['format', 'png']]], 'x'])

    const [attr, alt, [, title]] = imageOf(figure).c
    assert.deepEqual(attr, ['id', [], []])
    assert.deepEqual(alt, [pandoc.Str('a caption')])
    assert.equal(title, '')
    assert.match(argAfter('-o'), /\.png$/)
  })
})
