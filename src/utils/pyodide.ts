export type PythonStatus = 'Ready' | 'Loading Pyodide…' | 'Loading packages…' | 'Running…'
export interface PythonEntry {
  stream: 'stdout' | 'stderr'
  text: string
}
export interface PythonResult {
  output: string[]
  errors: string[]
  failed: boolean
  entries: PythonEntry[]
  elapsed: number
}

export function createPythonRunner() {
  let worker: Worker | undefined
  let loaded = false
  let busy = false
  let cancel: (() => void) | undefined

  function dispose() {
    worker?.terminate()
    worker = undefined
    loaded = false
    busy = false
    cancel?.()
  }

  return {
    dispose,
    run(code: string, change: (status: PythonStatus) => void): Promise<PythonResult> {
      if (busy) return Promise.reject(new Error('Python is already running.'))
      worker ??= new Worker(new URL('./pyodide.worker.ts', import.meta.url))
      const current = worker
      busy = true
      change(loaded ? 'Loading packages…' : 'Loading Pyodide…')
      return new Promise((resolve, reject) => {
        let timeout: ReturnType<typeof setTimeout>
        function clean() {
          clearTimeout(timeout)
          current.removeEventListener('message', receive)
          current.removeEventListener('error', failed)
          cancel = undefined
          busy = false
          change('Ready')
        }
        function fail(message: string) {
          clean()
          dispose()
          reject(new Error(message))
        }
        function waitForPackages() {
          clearTimeout(timeout)
          timeout = setTimeout(() => fail('Python packages did not load. Check the network connection and try again.'), 60000)
        }
        function receive(event: MessageEvent) {
          const { kind, result, error } = event.data
          if (kind === 'ready') {
            loaded = true
            change('Loading packages…')
            waitForPackages()
          } else if (kind === 'running') {
            change('Running…')
            clearTimeout(timeout)
            timeout = setTimeout(() => fail('Python stopped after 8 seconds. Check for an infinite loop and try again.'), 8000)
          } else if (kind === 'result') {
            clean()
            resolve(result)
          } else if (kind === 'load-error') {
            fail(error)
          }
        }
        function failed(event: ErrorEvent) {
          fail(event.message || 'The Python worker could not start.')
        }
        cancel = () => fail('Python execution was canceled.')
        current.addEventListener('message', receive)
        current.addEventListener('error', failed)
        if (loaded) waitForPackages()
        else timeout = setTimeout(() => fail('Pyodide did not load. Check the network connection and try again.'), 45000)
        current.postMessage(code)
      })
    },
  }
}
