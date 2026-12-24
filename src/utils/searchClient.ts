import { createCatalog, type SearchOptions, type SearchResults, type TextResults } from './search'
import type { SynopsisScheme } from '@/interfaces/synopsisInterface'

export function createSearchClient(loadSources: () => Promise<SynopsisScheme[]>) {
  let catalog: Promise<ReturnType<typeof createCatalog>> | undefined
  let worker: Worker | undefined
  let nextId = 0
  const requests = new Map<number, (result: TextResults | undefined) => void>()

  function stop() {
    worker?.terminate()
    worker = undefined
    for (const resolve of requests.values()) resolve(undefined)
    requests.clear()
  }

  async function run(query: string, options: SearchOptions): Promise<SearchResults> {
    try {
      const library = await (catalog ??= loadSources().then(createCatalog))
      const reference = library.reference(query, options)
      if (reference) return reference

      if (!worker) {
        worker = new Worker(new URL('./search.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = ({ data }) => {
          requests.get(data.id)?.(data.result)
          requests.delete(data.id)
        }
        worker.onerror = stop
        worker.postMessage(library.indexData())
      }

      const id = ++nextId
      const result = await new Promise<TextResults | undefined>(resolve => {
        requests.set(id, resolve)
        worker!.postMessage({ id, query, options })
      })
      if (result) return library.resolve(result)
    } catch (error) {
      console.error(error)
      catalog = undefined
      stop()
    }
    return { hits: [], failed: true }
  }

  return { run, stop }
}
