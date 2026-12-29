import { compareRevisions, simulate } from '../../../narrative/regression'
import { compile } from '../../../narrative/compiler'

self.onmessage = ({ data }) => {
  try {
    const result = simulate(compile(data.source), data.seed)
    const comparison =
      data.base && data.base !== data.source
        ? compareRevisions(data.base, data.source, data.seed)
        : undefined
    self.postMessage({ result, comparison })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
