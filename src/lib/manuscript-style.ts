import type { CSSProperties } from 'react'

// Measurement and rendering must use the exact same author-selected size.
export function manuscriptStyle(fontSize:number):CSSProperties {
  return { '--manuscript-size': fontSize+'px' } as CSSProperties
}
