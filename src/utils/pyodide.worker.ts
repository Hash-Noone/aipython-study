interface Namespace { destroy(): void }
interface Pyodide {
  setStdout(config: { batched(line: string): void }): void
  setStderr(config: { batched(line: string): void }): void
  loadPackagesFromImports(code: string): Promise<void>
  runPython(code: string): Namespace
  runPythonAsync(code: string, options: { globals: Namespace }): Promise<unknown>
}

const scope = self as unknown as {
  importScripts(url: string): void
  loadPyodide(options: { indexURL: string; stdin(): null }): Promise<Pyodide>
  postMessage(message: unknown): void
  onmessage: (event: MessageEvent<string>) => Promise<void>
}
const base = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
let python: Pyodide | undefined

scope.onmessage = async ({ data: code }) => {
  try {
    if (!python) {
      scope.importScripts(base + 'pyodide.js')
      python = await scope.loadPyodide({ indexURL: base, stdin: () => null })
      scope.postMessage({ kind: 'ready' })
    }
  } catch (error) {
    scope.postMessage({ kind: 'load-error', error: String(error) })
    return
  }

  const output: string[] = []
  const errors: string[] = []
  const capture = (lines: string[]) => (line: string) => {
    if (lines.length < 300) lines.push(line.slice(0, 2000))
    else if (lines.length === 300) lines.push('… output truncated …')
  }
  const start = performance.now()
  let namespace: Namespace | undefined
  let failed = false
  try {
    python.setStdout({ batched: capture(output) })
    python.setStderr({ batched: capture(errors) })
    await python.loadPackagesFromImports(code)
    scope.postMessage({ kind: 'running' })
    namespace = python.runPython('{"__name__": "__main__"}')
    await python.runPythonAsync(code, { globals: namespace })
  } catch (error) {
    failed = true
    errors.push(String(error))
  } finally {
    namespace?.destroy()
  }
  scope.postMessage({ kind: 'result', result: { output, errors, failed, elapsed: performance.now() - start } })
}

export {}
