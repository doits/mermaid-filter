#!/usr/bin/env node
// Stands in for mmdc in tests: records its arguments and writes a placeholder output file
const fs = require('fs')

const args = process.argv.slice(2)
fs.writeFileSync(process.env.FAKE_MMDC_ARGS, JSON.stringify(args))
const output = args[args.indexOf('-o') + 1]
fs.writeFileSync(output, output.endsWith('.svg') ? '<svg></svg>' : 'image')
