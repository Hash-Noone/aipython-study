import type { PythonEntry } from './pyodide'

interface Namespace { destroy(): void }
interface StreamWriter { write(buf: Uint8Array): number }
interface Pyodide {
  setStdout(config: StreamWriter): void
  setStderr(config: StreamWriter): void
  loadPackagesFromImports(code: string): Promise<void>
  runPython(code: string): Namespace
  runPythonAsync(code: string, options: { globals: Namespace }): Promise<unknown>
}

const scope = self as unknown as {
  importScripts(url: string): void
  loadPyodide(options: { indexURL: string; stdin(): null; env: Record<string, string> }): Promise<Pyodide>
  postMessage(message: unknown): void
  onmessage: (event: MessageEvent<string>) => Promise<void>
}
const base = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/'
let python: Pyodide | undefined

function capture(lines: string[], emit: (text: string) => void) {
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true })
  let lineOpen = false
  let remaining = 2000
  let truncated = false

  function collect(text: string) {
    let visible = ''
    for (let start = 0; start < text.length;) {
      if (!lineOpen) {
        if (lines.length >= 300) {
          if (lines.length === 300) {
            const notice = '… output truncated …'
            lines.push(notice)
            visible += notice + '\n'
          }
          break
        }
        lines.push('')
        lineOpen = true
        remaining = 2000
        truncated = false
      }
      const newline = text.indexOf('\n', start)
      const end = newline === -1 ? text.length : newline
      if (!truncated) {
        let stop = start
        while (stop < end && remaining > 0) {
          stop += text.codePointAt(stop)! > 0xffff ? 2 : 1
          remaining--
        }
        truncated = stop < end
        const part = text.slice(start, stop) + (truncated ? '… [line truncated]' : '')
        lines[lines.length - 1] += part
        visible += part
      }
      if (newline === -1) break
      visible += '\n'
      lineOpen = false
      start = end + 1
    }
    if (visible) emit(visible)
  }

  return {
    write(buf: Uint8Array) {
      collect(decoder.decode(buf, { stream: true }))
      return buf.length
    },
    flush() { collect(decoder.decode()) },
  }
}

scope.onmessage = async ({ data: code }) => {
  try {
    if (!python) {
      scope.importScripts(base + 'pyodide.js')
      python = await scope.loadPyodide({ indexURL: base, stdin: () => null, env: { PYTHONUNBUFFERED: '1' } })
      scope.postMessage({ kind: 'ready' })
    }
  } catch (error) {
    scope.postMessage({ kind: 'load-error', error: String(error) })
    return
  }

  const output: string[] = []
  const errors: string[] = []
  const entries: PythonEntry[] = []
  const diagnostics: string[] = []
  function emit(stream: PythonEntry['stream'], text: string) {
    const last = entries.at(-1)
    if (last?.stream === stream) last.text += text
    else entries.push({ stream, text })
  }
  const stdout = capture(output, (text) => emit('stdout', text))
  const stderr = capture(errors, (text) => emit('stderr', text))
  const start = performance.now()
  let namespace: Namespace | undefined
  let failed = false
  try {
    python.setStdout(stdout)
    python.setStderr(stderr)
    await python.loadPackagesFromImports(code)
    scope.postMessage({ kind: 'running' })
    namespace = python.runPython('{"__name__": "__main__"}')
    await python.runPythonAsync(code, { globals: namespace })
  } catch (error) {
    failed = true
    diagnostics.push(String(error))
  } finally {
    try {
      python.runPython('import sys\ntry:\n    sys.stdout.flush()\nfinally:\n    sys.stderr.flush()')
    } catch (error) {
      diagnostics.push(String(error))
    }
    stdout.flush()
    stderr.flush()
    namespace?.destroy()
  }
  if (diagnostics.length) {
    errors.push(...diagnostics)
    const last = entries.at(-1)
    emit('stderr', (last && !last.text.endsWith('\n') ? '\n' : '') + diagnostics.join('\n'))
  }
  scope.postMessage({ kind: 'result', result: { output, errors, entries, failed, elapsed: performance.now() - start } })
}
