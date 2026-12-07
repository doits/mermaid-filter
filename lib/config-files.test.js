const { describe, test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const tmp = require('tmp')

describe('config files in the working directory', () => {
  let savedEnv, savedCwd, argsFile, args

  before(() => {
    savedEnv = process.env
    savedCwd = process.cwd()
    const workDir = fs.realpathSync(tmp.dirSync({ unsafeCleanup: true }).name)
    for (const name of ['.mermaid-config.json', '.mermaid.css', '.puppeteer.json']) {
      fs.writeFileSync(path.join(workDir, name), name.endsWith('.css') ? '' : '{}')
    }
    argsFile = path.join(workDir, 'args.json')
    process.env = {
      ...Object.fromEntries(Object.entries(savedEnv).filter(([key]) => !key.startsWith('MERMAID_FILTER_'))),
      MERMAID_FILTER_CMD_MMDC: path.join(__dirname, 'fake-mmdc.js'),
      FAKE_MMDC_ARGS: argsFile
    }
    process.chdir(workDir)
    require('./filter').mermaid('CodeBlock', [['', ['mermaid'], []], 'x'])
    args = JSON.parse(fs.readFileSync(argsFile, 'utf8'))
  })

  after(() => {
    process.chdir(savedCwd)
    process.env = savedEnv
  })

  test('passes .mermaid-config.json and .mermaid.css', () => {
    assert.equal(args[args.indexOf('-c') + 1], path.join(process.cwd(), '.mermaid-config.json'))
    assert.equal(args[args.indexOf('-C') + 1], path.join(process.cwd(), '.mermaid.css'))
  })

  test('does not pass .puppeteer.json', () => {
    assert.equal(args.includes('-p'), false)
  })
})
