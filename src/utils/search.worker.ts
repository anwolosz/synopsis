import type { SearchIndexData, SearchOptions } from './search'
import { createTextSearch } from './textSearch'

type Request = SearchIndexData | { id: number, query: string, options: SearchOptions }
let search: ReturnType<typeof createTextSearch>

self.onmessage = ({ data }: MessageEvent<Request>) => {
  if ('documents' in data) {
    search = createTextSearch(data)
    return
  }
  self.postMessage({ id: data.id, result: search(data.query, data.options) })
}
