const pandoc = require('pandoc-filter')
/* global test jest describe expect beforeEach afterEach */
describe('mermaid', () => {
  let fs, execFile, filter
  beforeEach(() => {
    jest.mock('fs')
    jest.mock('tmp', () => ({
      fileSync: jest.fn().mockReturnValue({
        name: 'tmpfile'
      })
    }))
    jest.mock('child_process', () => ({
      execFileSync: jest.fn()
    }))
    fs = require('fs')
    execFile = require('child_process').execFileSync
    fs.existsSync = jest.fn().mockReturnValue(false)
    filter = require('./filter')

    fs.writeFileSync = jest.fn()
    fs.readFileSync = jest.fn().mockReturnValue('graph TD;\nA-->B;')
    jest.clearAllMocks()
  })

  afterEach(() => {
    delete process.env.MERMAID_FILTER_CMD_MMDC
  })

  function lastArgs () {
    return execFile.mock.lastCall[1]
  }

  function imageOf (figure) {
    return figure.c[2][0].c[0]
  }

  test('returns null for non code block', () => {
    const type = 'Paragraph'
    const value = []
    const format = ''
    const meta = {}

    expect(filter.mermaid(type, value, format, meta)).toBeNull()
  })

  test('returns null if no mermaid class', () => {
    const type = 'CodeBlock'
    const value = [['id', ['other']], 'graph TD;\nA-->B;']
    const format = ''
    const meta = {}

    expect(filter.mermaid(type, value, format, meta)).toBeNull()
  })

  test('runs the bundled mmdc with node and default options', () => {
    filter.mermaid('CodeBlock', [['id', ['mermaid']], 'x'])

    expect(execFile).toHaveBeenCalledTimes(1)
    expect(execFile.mock.lastCall[0]).toBe(process.execPath)
    const args = lastArgs()
    expect(args[0]).toMatch(/mermaid-cli[/\\]src[/\\]cli\.js$/)
    expect(args.slice(1)).toEqual(['-s', '1', '-i', 'tmpfile', '-t', 'default', '-b', 'white', '-o', 'tmpfile.svg'])
  })

  test('runs the mmdc given in MERMAID_FILTER_CMD_MMDC', () => {
    process.env.MERMAID_FILTER_CMD_MMDC = '/opt/mmdc'

    filter.mermaid('CodeBlock', [['id', ['mermaid']], 'x'])

    expect(execFile.mock.lastCall[0]).toBe('/opt/mmdc')
    expect(lastArgs()).toEqual(['-s', '1', '-i', 'tmpfile', '-t', 'default', '-b', 'white', '-o', 'tmpfile.svg'])
  })

  test('returns RawBlock for svg inline', () => {
    const block = filter.mermaid('CodeBlock', [['id', ['mermaid'], [['format', 'svg']]], 'x'])

    expect(block).toEqual(expect.objectContaining({
      t: 'RawBlock',
      c: ['html', 'graph TD;\nA-->B;']
    }))
    expect(lastArgs()).toEqual(expect.arrayContaining(['-o', 'tmpfile.svg']))
  })

  test('passes width as --size', () => {
    filter.mermaid('CodeBlock', [['id', ['mermaid'], [['width', '600']]], 'x'])

    expect(lastArgs()).toEqual(expect.arrayContaining(['--size', '600']))
  })

  test('rejects an invalid attribute value without running mmdc', () => {
    expect(() => filter.mermaid('CodeBlock', [['id', ['mermaid'], [['theme', '-o /elsewhere']]], 'x']))
      .toThrow('invalid value for attribute theme')
    expect(execFile).not.toHaveBeenCalled()
  })

  test('sets title as fig: if id starts with fig:', () => {
    const figure = filter.mermaid('CodeBlock',
      [['fig:someref', ['mermaid'], [['format', 'png']]], 'x'])

    expect(figure.t).toBe('Figure')
    expect(imageOf(figure)).toEqual({
      t: 'Image',
      c: [
        ['fig:someref', [], []],
        [pandoc.Str('')],
        [expect.stringMatching(/^data:image\/png;base64,/), 'fig:']
      ]
    })
  })

  test('sets alt from caption attribute', () => {
    const figure = filter.mermaid('CodeBlock',
      [['id', ['mermaid'], [['caption', 'a caption'], ['format', 'png']]], 'x'])

    expect(figure.t).toBe('Figure')
    expect(imageOf(figure)).toEqual({
      t: 'Image',
      c: [
        ['id', [], []],
        [pandoc.Str('a caption')],
        [expect.any(String), '']
      ]
    })
    expect(lastArgs()).toEqual(expect.arrayContaining(['-o', 'tmpfile.png']))
  })
})
