// Blank source lines separate paragraphs. They are never additional printable lines.
export function printParagraphs(text: string) {
  return text
    .normalize('NFC')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/[ \t]+/g, ' '))
    .filter(Boolean)
}
