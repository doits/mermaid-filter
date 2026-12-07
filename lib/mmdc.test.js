const { describe, test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const tmp = require('tmp')
const filter = require('./filter')

describe('mermaid with the real mmdc', () => {
  let workDir, savedEnv

  beforeEach(() => {
    savedEnv = process.env
    workDir = tmp.dirSync({ unsafeCleanup: true }).name
    const puppeteerConfig = path.join(workDir, 'puppeteer.json')
    // Chrome's sandbox needs user namespaces, which CI runners may not allow
    fs.writeFileSync(puppeteerConfig, JSON.stringify({ args: ['--no-sandbox'] }))
    process.env = {
      ...Object.fromEntries(Object.entries(savedEnv).filter(([key]) => !key.startsWith('MERMAID_FILTER_'))),
      MERMAID_FILTER_PUPPETEER_CONFIG: puppeteerConfig
    }
  })

  afterEach(() => {
    process.env = savedEnv
  })

  test('renders a plain mermaid block as inline svg', () => {
    const block = filter.mermaid('CodeBlock', [['', ['mermaid'], []], 'graph TD;\nA-->B;'])

    assert.equal(block.t, 'RawBlock')
    assert.equal(block.c[0], 'html')
    assert.match(block.c[1], /^<svg[\s>]/)
  })

  for (const attribute of ['theme', 'background', 'width', 'scale']) {
    test(`runs no shell command from the ${attribute} attribute`, () => {
      const marker = path.join(workDir, 'marker')

      try {
        filter.mermaid('CodeBlock', [['', ['mermaid'], [[attribute, `1;touch ${marker};`]]], 'graph TD;\nA-->B;'])
      } catch (e) {}

      assert.equal(fs.existsSync(marker), false)
    })
  }

  test('writes no file to a location given by attributes', () => {
    const outDir = path.join(workDir, 'out')

    filter.mermaid('CodeBlock', [['', ['mermaid'], [['loc', outDir], ['filename', 'diagram']]], 'graph TD;\nA-->B;'])

    assert.equal(fs.existsSync(outDir), false)
  })
})
