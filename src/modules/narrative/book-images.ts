import type { BookBundle } from '@/types/book'
import { proseImageName } from '../../../narrative/prose'

export function bookImages(bundle: BookBundle) {
  const names = new Set(bundle.illustrations.flatMap((i) => (i.assetName ? [i.assetName] : [])))
  const cover = bundle.meta.coverConfig?.imageName
  if (cover) names.add(cover)
  return [...names].filter((name) => proseImageName(name) === name && !/[()]/.test(name))
}
