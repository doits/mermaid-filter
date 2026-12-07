/* global describe it test expect */
const utils = require('./filter')

describe('getOptions', () => {
  test('sets default options', () => {
    const options = utils.getOptions([], {})

    expect(options).toEqual(expect.objectContaining({
      width: '',
      format: 'svg',
      loc: 'inline'
    }))
  })

  test('passes config files as separate arguments', () => {
    const options = utils.getOptions([], {
      MERMAID_FILTER_MERMAID_CONFIG: __filename,
      MERMAID_FILTER_MERMAID_CSS: __filename,
      MERMAID_FILTER_PUPPETEER_CONFIG: __filename
    })

    expect(options.configArgs).toEqual(['-c', __filename, '-C', __filename, '-p', __filename])
  })

  describe('env overrides', () => {
    it.each([
      ['width', 600],
      ['format', 'svg'],
      ['loc', 'img'],
      ['theme', 'forest'],
      ['background', 'transparent'],
      ['caption', 'caption'],
      ['filename', 'filename'],
      ['scale', 2],
      ['imageClass', 'imageClass']
    ])('overrides options for %s from env', (key, value) => {
      const options = utils.getOptions([], { [`MERMAID_FILTER_${key.toUpperCase()}`]: value })
      expect(options[key]).toBe(value)
    })
  })

  describe('attribute overrides', () => {
    it.each([
      ['width', '600'],
      ['format', 'png'],
      ['theme', 'forest'],
      ['background', '#fafafa'],
      ['caption', 'a caption; with "quotes"'],
      ['scale', '1.5'],
      ['imageClass', 'diagram']
    ])('overrides options for %s from attributes', (key, value) => {
      const options = utils.getOptions([[key, value]], {})
      expect(options[key]).toBe(value)
    })

    it.each([
      ['width', '600px'],
      ['format', 'svg;'],
      ['theme', '-o'],
      ['background', 'red blue'],
      ['scale', '1e3']
    ])('rejects %s=%s', (key, value) => {
      expect(() => utils.getOptions([[key, value]], {})).toThrow(`invalid value for attribute ${key}`)
    })

    it.each([
      ['loc', 'img'],
      ['filename', 'diagram'],
      ['configArgs', '-p']
    ])('ignores the %s attribute', (key, value) => {
      const defaults = utils.getOptions([], {})
      const options = utils.getOptions([[key, value]], {})
      expect(options[key]).toEqual(defaults[key])
    })
  })
})
