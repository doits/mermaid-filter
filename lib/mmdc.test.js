/* global describe test expect beforeEach afterEach jest */
const fs = require('fs')
const path = require('path')
const tmp = require('tmp')

const MMDC_TIMEOUT = 60000

describe('mermaid with the real mmdc', () => {
  let filter, workDir, savedEnv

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
    jest.isolateModules(() => {
      filter = require('./filter')
    })
  })

  afterEach(() => {
    process.env = savedEnv
  })

  test('renders a plain mermaid block as inline svg', () => {
    const block = filter.mermaid('CodeBlock', [['', ['mermaid'], []], 'graph TD;\nA-->B;'])

    expect(block.t).toBe('RawBlock')
    expect(block.c[0]).toBe('html')
    expect(block.c[1]).toMatch(/^<svg[\s>]/)
  }, MMDC_TIMEOUT)

  test.each(['theme', 'background', 'width', 'scale'])('runs no shell command from the %s attribute', (attribute) => {
    const marker = path.join(workDir, 'marker')

    try {
      filter.mermaid('CodeBlock', [['', ['mermaid'], [[attribute, `1;touch ${marker};`]]], 'graph TD;\nA-->B;'])
    } catch (e) {}

    expect(fs.existsSync(marker)).toBe(false)
  }, MMDC_TIMEOUT)

  test('writes no file to a location given by attributes', () => {
    const outDir = path.join(workDir, 'out')

    filter.mermaid('CodeBlock', [['', ['mermaid'], [['loc', outDir], ['filename', 'diagram']]], 'graph TD;\nA-->B;'])

    expect(fs.existsSync(outDir)).toBe(false)
  }, MMDC_TIMEOUT)
})
