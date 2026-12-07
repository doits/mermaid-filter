const { describe, test } = require('node:test')
const assert = require('node:assert/strict')
const utils = require('./filter')

describe('getOptions', () => {
  test('sets default options', () => {
    const options = utils.getOptions([], {})

    assert.equal(options.width, '')
    assert.equal(options.format, 'svg')
    assert.equal(options.loc, 'inline')
  })

  test('passes config files as separate arguments', () => {
    const options = utils.getOptions([], {
      MERMAID_FILTER_MERMAID_CONFIG: __filename,
      MERMAID_FILTER_MERMAID_CSS: __filename,
      MERMAID_FILTER_PUPPETEER_CONFIG: __filename
    })

    assert.deepEqual(options.configArgs, ['-c', __filename, '-C', __filename, '-p', __filename])
  })

  describe('env overrides', () => {
    for (const [key, value] of [
      ['width', 600],
      ['format', 'svg'],
      ['loc', 'img'],
      ['theme', 'forest'],
      ['background', 'transparent'],
      ['caption', 'caption'],
      ['filename', 'filename'],
      ['scale', 2],
      ['imageClass', 'imageClass']
    ]) {
      test(`overrides options for ${key} from env`, () => {
        const options = utils.getOptions([], { [`MERMAID_FILTER_${key.toUpperCase()}`]: value })
        assert.equal(options[key], value)
      })
    }
  })

  describe('attribute overrides', () => {
    for (const [key, value] of [
      ['width', '600'],
      ['format', 'png'],
      ['theme', 'forest'],
      ['background', '#fafafa'],
      ['caption', 'a caption; with "quotes"'],
      ['scale', '1.5'],
      ['imageClass', 'diagram']
    ]) {
      test(`overrides options for ${key} from attributes`, () => {
        const options = utils.getOptions([[key, value]], {})
        assert.equal(options[key], value)
      })
    }

    for (const [key, value] of [
      ['width', '600px'],
      ['format', 'svg;'],
      ['theme', '-o'],
      ['background', 'red blue'],
      ['scale', '1e3']
    ]) {
      test(`rejects ${key}=${value}`, () => {
        assert.throws(() => utils.getOptions([[key, value]], {}), new RegExp(`invalid value for attribute ${key}`))
      })
    }

    for (const [key, value] of [
      ['loc', 'img'],
      ['filename', 'diagram'],
      ['configArgs', '-p']
    ]) {
      test(`ignores the ${key} attribute`, () => {
        const defaults = utils.getOptions([], {})
        const options = utils.getOptions([[key, value]], {})
        assert.deepEqual(options[key], defaults[key])
      })
    }
  })
})
