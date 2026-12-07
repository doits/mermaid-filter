#! /usr/bin/env node
const pandoc = require('pandoc-filter')
const filter = require('./lib/filter')

pandoc.toJSONFilter(function (ele, format, meta) {
  return filter.mermaid(ele.t, ele.c, format, meta)
})
