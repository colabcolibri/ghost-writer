export const GITHUB_REPO_URL = 'https://github.com/colabcolibri/ghost-writer'

// The showcase only publishes this reviewed example, never a studio manuscript.
const id = 'a-frequencia-das-aguas'
const base = `published/gamebooks/${id}`

export const showcaseGamebook = {
  title: 'A frequência das águas',
  source: `examples/${id}.ghost`,
  reader: `./${base}.html`,
  print: `./${base}.pdf`,
}
