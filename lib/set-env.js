// For tests: drops every MERMAID_FILTER_* variable, sets the given ones and returns a function that restores
// the environment. It changes process.env in place, since child processes may not see a replaced object.
module.exports = function setEnv (values) {
  const saved = { ...process.env }
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('MERMAID_FILTER_')) delete process.env[key]
  }
  Object.assign(process.env, values)
  return function restore () {
    for (const key of Object.keys(process.env)) {
      if (!(key in saved)) delete process.env[key]
    }
    Object.assign(process.env, saved)
  }
}
