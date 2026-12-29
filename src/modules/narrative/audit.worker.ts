import { inspectRoutes, type Story } from '../../../narrative/index'

self.onmessage = ({ data }: MessageEvent<{ story: Story; seed: number }>) => {
  try {
    self.postMessage({ report: inspectRoutes(data.story, data.seed) })
  } catch (error) {
    self.postMessage({ failure: String(error) })
  }
}
