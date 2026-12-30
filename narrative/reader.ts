import { renderProse } from './prose-dom.ts'
import { runtime, type Story, type Value } from './runtime.ts'
import { icon } from './icons.ts'

export function read(story: Story, edition: string, title: string, media: Record<string, string>) {
  const engine = runtime(story)
  const main = document.querySelector('main')!
  const art = document.getElementById('art')!
  const dialog = document.querySelector('dialog')!
  const key = 'ghostbook:' + edition + ':'
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0]
  const tx = (pt: string, en: string) => (story.lang === 'en' ? en : pt)
  let prior: Record<string, Value> = {}
  let seed = random(),
    state = engine.start(seed)
  const settings = { size: 21, theme: story.theme || 'paper', sans: false }
  const music = story.audio ? new Audio(media[story.audio]) : null
  if (music) music.loop = true
  function element<K extends keyof HTMLElementTagNameMap>(
    parent: HTMLElement,
    tag: K,
    text = '',
    cls = '',
  ) {
    const e = document.createElement(tag)
    e.className = cls
    e.textContent = text
    parent.append(e)
    return e
  }
  function action(parent: HTMLElement, label: string, fn: () => void, glyph = '', compact = false) {
    const el = element(parent, 'button', compact ? '' : label)
    if (glyph) el.prepend(icon(glyph))
    if (compact) {
      el.title = label
      el.setAttribute('aria-label', label)
    }
    el.onclick = () => {
      try {
        fn()
      } catch (e) {
        notice(String(e))
      }
    }
    return el
  }
  function panel(label: string) {
    dialog.replaceChildren()
    const row = element(dialog, 'div', '', 'row')
    const heading = element(row, 'h2', label)
    heading.id = 'panel-heading'
    action(row, tx('Fechar', 'Close'), () => dialog.close(), 'close', true)
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  function notice(message: string) {
    panel(tx('Aviso', 'Notice'))
    element(dialog, 'p', message)
  }
  function decide(question: string, detail: string, accept: string, proceed: () => void) {
    panel(question)
    element(dialog, 'p', detail)
    const row = element(dialog, 'div', '', 'row')
    action(row, tx('Cancelar', 'Cancel'), savePanel).focus()
    action(row, accept, proceed)
  }
  function preferences() {
    document.documentElement.dataset.theme = settings.theme
    document.documentElement.style.setProperty('--size', settings.size / 16 + 'rem')
    if (settings.sans) document.documentElement.style.setProperty('--face', 'system-ui,sans-serif')
    else document.documentElement.style.removeProperty('--face')
  }
  function adjust() {
    panel(tx('Leitura', 'Reading'))
    function options(label: string, items: [string, boolean, () => void][]) {
      element(dialog, 'h3', label)
      const row = element(dialog, 'div', '', 'row')
      for (const [text, active, update] of items) {
        const b = action(row, text, () => {
          update()
          preferences()
          adjust()
          dialog.querySelectorAll('button').forEach((el) => {
            if (el.textContent === text) el.focus()
          })
          try {
            localStorage.setItem(key + 'settings', JSON.stringify(settings))
          } catch {}
        })
        b.setAttribute('aria-pressed', String(active))
      }
    }
    options(tx('Tema', 'Theme'), [
      [tx('Papel', 'Paper'), settings.theme === 'paper', () => (settings.theme = 'paper')],
      [tx('Claro', 'Light'), settings.theme === 'snow', () => (settings.theme = 'snow')],
      [tx('Noite', 'Night'), settings.theme === 'night', () => (settings.theme = 'night')],
    ])
    options(tx('Fonte', 'Font'), [
      [tx('Literária', 'Literary'), !settings.sans, () => (settings.sans = false)],
      [tx('Sem serifa', 'Sans serif'), settings.sans, () => (settings.sans = true)],
    ])
    options(tx('Tamanho · ', 'Size · ') + settings.size + ' px', [
      ['A−', false, () => (settings.size = Math.max(16, settings.size - 1))],
      [tx('Padrão', 'Default'), false, () => (settings.size = 21)],
      ['A+', false, () => (settings.size = Math.min(32, settings.size + 1))],
    ])
  }
  function serialize(portable = false) {
    return JSON.stringify({
      version: 1,
      edition,
      seed,
      path: state.path,
      prior,
      at: state.at,
      trace: portable ? engine.trace(state.path, seed, prior) : undefined,
      scene: engine.view(state).scene.title,
      time: Date.now(),
    })
  }
  function restore(raw: string) {
    const save = JSON.parse(raw)
    if (
      save.version !== 1 ||
      (!story.accepts?.includes(save.edition) && save.edition !== edition) ||
      !Number.isInteger(save.seed)
    )
      throw Error(
        tx('Esta partida pertence a outra edição.', 'This save belongs to another edition.'),
      )
    const previous = engine.carry(save.prior)
    const next =
      save.edition === edition
        ? engine.replay(save.path, save.seed, previous)
        : engine.migrate(save.trace, save.seed, save.at, previous)
    const load = () => {
      prior = previous
      state = next
      seed = save.seed
      render()
    }
    if (save.edition === edition) return load()
    decide(
      tx('Recriar esta rota?', 'Replay this route?'),
      tx(
        'Esta partida pertence a outra edição. As regras atuais podem mudar o resultado.',
        'This save belongs to another edition. The current rules may change the outcome.',
      ),
      tx('Recriar rota', 'Replay route'),
      load,
    )
  }
  function savePanel() {
    panel(tx('Partidas', 'Saved games'))
    const revision = element(dialog, 'details')
    element(revision, 'summary', tx('Código da edição', 'Edition code'))
    element(revision, 'small', edition)
    for (const n of [1, 2, 3]) {
      const row = element(dialog, 'div', '', 'row')
      let raw: string | null = null
      try {
        raw = localStorage.getItem(key + n)
      } catch {}
      let scene = ''
      try {
        if (raw) scene = JSON.parse(raw).scene || tx('Partida salva', 'Saved game')
      } catch {
        scene = tx('Arquivo inválido', 'Invalid file')
      }
      const span = element(row, 'span', n + ' · ' + (scene || tx('Vazio', 'Empty')))
      if (raw)
        try {
          const data = JSON.parse(raw)
          if (data.time)
            element(span, 'small', new Date(data.time).toLocaleString(story.lang ?? 'pt-BR'))
        } catch {}
      action(row, tx('Salvar', 'Save'), () => {
        const store = () => {
          localStorage.setItem(key + n, serialize())
          savePanel()
        }
        if (!raw) return store()
        decide(
          tx('Substituir a partida ', 'Replace save ') + n + '?',
          scene +
            ' · ' +
            tx(
              'O progresso anterior neste espaço será perdido.',
              'Previous progress in this slot will be lost.',
            ),
          tx('Substituir', 'Replace'),
          store,
        )
      }).setAttribute('aria-label', tx('Salvar ', 'Save ') + n)
      const open = action(row, tx('Abrir', 'Open'), () => {
        if (raw) restore(raw)
      })
      open.disabled = !raw
      open.setAttribute('aria-label', tx('Abrir ', 'Open ') + n)
    }
    const tools = element(dialog, 'div', '', 'row')
    action(tools, tx('Baixar partida', 'Download save'), () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([serialize(true)], { type: 'application/json' }))
      a.download = 'partida.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    })
    action(tools, tx('Importar partida', 'Import save'), () => {
      const file = document.createElement('input')
      file.type = 'file'
      file.accept = '.json'
      file.onchange = async () => {
        try {
          if (file.files?.[0]) restore(await file.files[0].text())
        } catch (e) {
          notice(String(e))
        }
      }
      file.click()
    })
    action(dialog, tx('Recomeçar', 'Restart'), () => {
      decide(
        tx('Recomeçar a leitura?', 'Restart reading?'),
        tx(
          'Você voltará ao início. Os três espaços salvos serão preservados.',
          'Return to the beginning and keep all three save slots.',
        ),
        tx('Recomeçar', 'Restart'),
        () => {
          prior = {}
          seed = random()
          state = engine.start(seed)
          render()
        },
      )
    })
  }
  function journal() {
    panel(tx('Caminho percorrido', 'Reading history'))
    let current = engine.start(seed, prior)
    for (const [i, index] of state.path.entries()) {
      const v = engine.view(current)
      const button = action(
        dialog,
        v.scene.title + ' · ' + v.choices[index].label,
        () => go(i),
        'back',
      )
      button.className = 'log'
      current = engine.choose(current, index)
    }
    element(dialog, 'p', engine.view(state).scene.title + tx(' · agora', ' · now'))
  }
  function sheet() {
    panel(tx('Ficha', 'Character sheet'))
    for (const stat of story.stats) {
      const row = element(dialog, 'div', '', 'row')
      element(row, 'span', stat.label)
      const value = state.vars[stat.id]
      element(
        row,
        'strong',
        typeof value === 'boolean' ? (value ? tx('Sim', 'Yes') : tx('Não', 'No')) : String(value),
      )
    }
  }
  function go(length: number) {
    state = engine.replay(state.path.slice(0, length), seed, prior)
    render()
  }
  const progress = element(document.body, 'div', '', 'reading-progress')
  progress.setAttribute('aria-hidden', 'true')
  function position() {
    const distance = document.documentElement.scrollHeight - window.innerHeight
    progress.style.transform =
      'scaleX(' + (distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0) + ')'
  }
  window.addEventListener('scroll', position, { passive: true })
  new ResizeObserver(position).observe(main)
  function render() {
    dialog.close()
    main.replaceChildren()
    const v = engine.view(state)
    const photo = v.scene.art || story.art
    document.body.classList.toggle('illustrated', !!photo)
    art.style.backgroundImage = photo ? 'url(' + media[photo] + ')' : 'none'
    const choices = v.choices.filter((c) => c.enabled || c.marked)
    const bar = element(main, 'header')
    const brand = element(bar, 'div', '', 'brand')
    element(brand, 'span', title)
    brand.prepend(icon('book'))
    if (music) {
      const button = action(
        bar,
        tx('Trilha sonora', 'Soundtrack'),
        () => {
          if (music.paused)
            music
              .play()
              .then(() => button.setAttribute('aria-pressed', 'true'))
              .catch(() => notice(tx('Áudio indisponível', 'Audio unavailable')))
          else {
            music.pause()
            button.setAttribute('aria-pressed', 'false')
          }
        },
        'sound',
        true,
      )
      button.setAttribute('aria-pressed', String(!music.paused))
    }
    action(bar, tx('Caminho percorrido', 'Reading history'), journal, 'list', true)
    const font = action(bar, 'Aa', adjust)
    font.title = tx('Leitura', 'Reading')
    font.setAttribute('aria-label', tx('Leitura', 'Reading'))
    font.style.font = '1.25rem Georgia'
    action(bar, tx('Partidas', 'Saved games'), savePanel, 'save', true)
    const page = element(main, 'section')
    element(
      page,
      'div',
      (v.scene.act ? v.scene.act + ' · ' : '') +
        tx('Passagem ', 'Passage ') +
        String(state.path.length + 1).padStart(2, '0'),
      'kicker',
    )
    const heading = element(page, 'h1', v.scene.title)
    heading.tabIndex = -1
    const article = element(page, 'article')
    renderProse(article, v.text, (name) => media[name], v.arrival, story.lang === 'en')
    if (choices.length) {
      const nav = element(page, 'nav')
      nav.setAttribute('aria-labelledby', 'decision')
      const label = element(
        nav,
        'h2',
        choices.length === 1
          ? tx('Próximo passo', 'Next step')
          : tx('Qual é a sua escolha?', 'What will you do?'),
      )
      label.id = 'decision'
      const skip = element(bar, 'a', tx('Ir às escolhas', 'Skip to choices'), 'skip-choices')
      bar.prepend(skip)
      skip.href = '#decision'
      label.tabIndex = -1
      skip.onclick = (event) => {
        event.preventDefault()
        label.focus({ preventScroll: true })
        nav.scrollIntoView({ block: 'start' })
      }
      choices.forEach((c, i) => {
        const b = action(nav, c.label, () => {
          state = engine.choose(state, c.index)
          render()
        })
        const number = element(b, 'span', String(i + 1).padStart(2, '0'), 'num')
        number.setAttribute('aria-hidden', 'true')
        b.prepend(number)
        if (c.marked) {
          b.disabled = true
          element(b, 'small', tx('Já utilizada', 'Already used'))
        } else b.append(icon('next'))
      })
    }
    if (v.scene.end) {
      element(page, 'p', tx('◆ Fim', '◆ The end'), 'end')
      if (story.legacy?.length)
        action(
          page,
          tx('Nova partida com legado', 'New game with carryover'),
          () => {
            const nextSeed = random()
            const previous = engine.carry(state.vars)
            const next = engine.start(nextSeed, previous)
            seed = nextSeed
            prior = previous
            state = next
            render()
          },
          'next',
        )
      action(page, tx('Revisitar decisões', 'Review choices'), journal, 'list')
    } else if (!choices.some((c) => c.enabled))
      element(
        page,
        'p',
        tx('Sem saída. Volte uma decisão.', 'No choices available. Go back one step.'),
      )
    const footer = element(main, 'footer')
    if (state.path.length)
      action(footer, tx('Voltar', 'Back'), () => go(state.path.length - 1), 'back')
    if (story.stats.length) action(footer, tx('Ficha', 'Character sheet'), sheet, 'sheet')
    const status = element(footer, 'span', '', 'status')
    try {
      localStorage.setItem(key + 'auto', serialize())
      status.append(icon('check'), tx('Progresso salvo', 'Progress saved'))
    } catch {
      status.textContent =
        window.top === window
          ? tx(
              'Sem armazenamento local. Baixe sua partida.',
              'No local storage. Download your save.',
            )
          : tx('Prévia', 'Preview')
    }
    heading.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    position()
  }
  try {
    const prefs = JSON.parse(localStorage.getItem(key + 'settings') || 'null')
    if (
      prefs &&
      ['paper', 'snow', 'night'].includes(prefs.theme) &&
      prefs.size >= 16 &&
      prefs.size <= 32
    )
      Object.assign(settings, prefs)
  } catch {}
  preferences()
  let raw: string | null = null
  try {
    raw = localStorage.getItem(key + 'auto')
  } catch {}
  if (raw)
    try {
      restore(raw)
      return
    } catch {
      render()
      notice(
        tx('Não foi possível restaurar a partida anterior.', 'Could not restore the last game.'),
      )
      return
    }
  render()
}
