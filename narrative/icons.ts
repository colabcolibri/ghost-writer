// Fixed path data only. Manuscript text is always assigned through textContent.
export function icon(name: string) {
  const paths: Record<string, string> = {
    book: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
    save: 'M6 3h12v18l-6-4-6 4z',
    next: 'M3 12h17m-7-7 7 7-7 7',
    back: 'M9 5l-6 6 6 6M3 11h11q7 0 7 8',
    list: 'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
    close: 'M5 5l14 14m0-14L5 19',
    check: 'M4 13l5 5L20 6',
    sheet: 'M4 5h16v16H4zM8 3v4m8-4v4M8 12h8m-8 4h5',
    sound: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  for (const [attr, value] of Object.entries({
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.55',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }))
    svg.setAttribute(attr, value)
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', paths[name])
  svg.append(path)
  return svg
}
