const path = require('path')
const fs = require('fs')
const pandoc = require('pandoc-filter')
const { execFileSync } = require('child_process')
const sanfile = require('sanitize-filename')
const prefix = 'diagram'
let counter = 0
const folder = process.cwd()
const tmp = require('tmp')
const mmdcCli = path.join(path.dirname(require.resolve('@mermaid-js/mermaid-cli')), 'cli.js')

// Block attributes that may override an option, with the values they accept.
// Everything else, loc and filename included, is set through the environment only.
const attributeValues = {
  caption: /^.*$/s,
  imageClass: /^.*$/s,
  format: /^(svg|png|pdf)$/,
  theme: /^[a-z][a-z-]*$/,
  width: /^[1-9][0-9]*$/,
  scale: /^[0-9]+(\.[0-9]+)?$/,
  background: /^#?[A-Za-z0-9]+$/
}

// attributes are passed as an array of arrays
// ex: [['width', '600'], ['format', 'svg']]
function getOptions (attrs, env) {
  env = env || process.env
  const options = {
    width: env.MERMAID_FILTER_WIDTH || '',
    format: env.MERMAID_FILTER_FORMAT || 'svg',
    loc: env.MERMAID_FILTER_LOC || 'inline',
    theme: env.MERMAID_FILTER_THEME || 'default',
    background: env.MERMAID_FILTER_BACKGROUND || 'white',
    caption: env.MERMAID_FILTER_CAPTION || '',
    filename: env.MERMAID_FILTER_FILENAME || '',
    scale: env.MERMAID_FILTER_SCALE || 1,
    imageClass: env.MERMAID_FILTER_IMAGECLASS || '',
    configArgs: []
  }
  const configFile = env.MERMAID_FILTER_MERMAID_CONFIG || path.join(folder, '.mermaid-config.json')
  if (fs.existsSync(configFile)) {
    options.configArgs.push('-c', configFile)
  }
  const cssFile = env.MERMAID_FILTER_MERMAID_CSS || path.join(folder, '.mermaid.css')
  if (fs.existsSync(cssFile)) {
    options.configArgs.push('-C', cssFile)
  }
  // Only from the environment: puppeteer's launch options choose the browser executable
  if (env.MERMAID_FILTER_PUPPETEER_CONFIG) {
    options.configArgs.push('-p', env.MERMAID_FILTER_PUPPETEER_CONFIG)
  }
  for (const [key, value] of attrs || []) {
    const accepted = attributeValues[key]
    if (!accepted) continue
    if (!accepted.test(value)) {
      throw new Error(`mermaid-filter: invalid value for attribute ${key}: ${JSON.stringify(value)}`)
    }
    options[key] = value
  }

  if (options.caption !== '' && options.filename === '') {
    options.filename = sanfile(options.caption, { replacement: '' }).replace(/[#$~%+;()[\]{}&=_\-\s]/g, '')
  }

  if (options.filename === '') {
    options.filename = `${prefix}-${counter}`
  }
  return options
}

function mermaid (type, value, _format, _meta) {
  if (type !== 'CodeBlock') return null
  const attrs = value[0]
  const content = value[1]
  const id = attrs[0]
  const classes = attrs[1]
  if (classes.indexOf('mermaid') < 0) return null

  const options = getOptions(attrs[2])
  counter++
  const workDir = tmp.dirSync({ unsafeCleanup: true })
  try {
    const input = path.join(workDir.name, 'diagram.mmd')
    const output = path.join(workDir.name, `diagram.${options.format}`)
    fs.writeFileSync(input, content)
    const args = [...options.configArgs]
    if (options.width) args.push('--size', String(options.width))
    args.push('-s', String(options.scale), '-i', input, '-t', options.theme, '-b', options.background, '-o', output)
    if (process.env.MERMAID_FILTER_CMD_MMDC) {
      execFileSync(process.env.MERMAID_FILTER_CMD_MMDC, args)
    } else {
      execFileSync(process.execPath, [mmdcCli, ...args])
    }

    let src
    if (options.loc !== 'inline') {
      src = path.join(options.loc, `${options.filename}.${options.format}`)
      fs.mkdirSync(path.dirname(src), { recursive: true })
      fs.copyFileSync(output, src)
    } else if (options.format === 'svg') {
      return pandoc.RawBlock('html', fs.readFileSync(output, 'utf8'))
    } else if (options.format === 'pdf') {
      // pandoc reads the image after the filter has exited, so this file has to outlive the run
      src = tmp.tmpNameSync({ postfix: '.pdf' })
      fs.copyFileSync(output, src)
    } else {
      src = 'data:image/png;base64,' + fs.readFileSync(output).toString('base64')
    }

    const imageClasses = options.imageClass ? [options.imageClass] : []
    const fig = id.startsWith('fig:') ? 'fig:' : ''

    return pandoc.Figure(
      [id, imageClasses, []],
      // caption=[Array<inline>,Array<block>]
      [undefined, [
        pandoc.Plain([pandoc.Str(options.caption)])
      ]],
      [pandoc.Plain(
        [pandoc.Image(
          [id, imageClasses, []],
          [pandoc.Str(options.caption)],
          [src, fig]
        )]
      )]
    )
  } finally {
    workDir.removeCallback()
  }
}

exports.mermaid = mermaid
exports.getOptions = getOptions
