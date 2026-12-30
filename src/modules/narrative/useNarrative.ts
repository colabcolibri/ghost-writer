import { draftsFor, removeIfUnchanged, type LocalDraft } from './drafts'
import type { Suggestion } from './Proposal'
import { useEffect, useLayoutEffect, useState, useRef } from 'react'

export function download(name: string, text: string | Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    text instanceof Blob
      ? text
      : new Blob([text], { type: name.endsWith('.html') ? 'text/html' : 'text/plain' }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
type FileState = { source: string; revision: string }
export function useNarrative(
  id: string,
  title: string,
  agentBusy: boolean,
  pendingReview: boolean,
  en: boolean,
) {
  const url = '/api/books/' + encodeURIComponent(id) + '/narrative'
  const prefix = 'gw:draft:' + url
  const [session] = useState(() => Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'))
  const key = prefix + ':' + session
  const [proposal, suggest] = useState<Suggestion>()
  const undo = useRef<string[]>([]),
    redo = useRef<string[]>([])
  const [file, setFile] = useState<FileState>()
  const [source, setSource] = useState('')
  const [drafts, setDrafts] = useState<LocalDraft[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    fetch(url, { signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) throw Error(res.statusText)
        const data: FileState & { proposal?: Suggestion } = await res.json()
        suggest(data.proposal)
        setFile(data)
        setSource(data.source)
        try {
          const found = draftsFor(localStorage, prefix, data.source)
          setDrafts(found.drafts)
          if (found.damaged) setError('Há um rascunho local ilegível.')
        } catch {
          setError('Não foi possível ler o rascunho local.')
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(String(e))
      })
    return () => abort.abort()
  }, [url, prefix])
  const [syncVersion, synced] = useState(0)
  const current = useRef({ file, protected: false })
  useLayoutEffect(() => {
    current.current = {
      file,
      protected: busy || pendingReview || drafts.length > 0 || source !== file?.source,
    }
  }, [file, source, busy, pendingReview, drafts])
  const wasBusy = useRef(agentBusy)
  useEffect(() => {
    const finished = wasBusy.current && !agentBusy
    wasBusy.current = agentBusy
    let abort: AbortController | undefined
    async function refresh() {
      const base = current.current.file
      if (!base) return
      abort?.abort()
      abort = new AbortController()
      const { signal } = abort
      try {
        const response = await fetch(url, { signal })
        if (!response.ok) throw Error(response.statusText)
        const data: FileState & { proposal?: Suggestion } = await response.json()
        if (signal.aborted || current.current.file !== base) return
        suggest(data.proposal)
        if (data.revision !== base.revision) {
          if (current.current.protected) {
            setError(
              en
                ? 'Another revision was saved. Your local changes were kept. Compare versions before saving.'
                : 'Outra versão foi salva. Suas alterações locais foram mantidas. Compare as versões antes de salvar.',
            )
            return
          }
          undo.current = []
          redo.current = []
          setFile(data)
          setSource(data.source)
        }
        synced((v) => v + 1)
      } catch (e) {
        if (!signal.aborted) setError(String(e))
      }
    }
    if (finished) void refresh()
    window.addEventListener('focus', refresh)
    return () => {
      abort?.abort()
      window.removeEventListener('focus', refresh)
    }
  }, [agentBusy, url, en])
  async function review(remove = false) {
    try {
      const response = await fetch(
        url,
        remove
          ? {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: proposal?.id }),
            }
          : {},
      )
      if (!response.ok) throw Error('Não foi possível consultar a proposta.')
      const data = await response.json()
      suggest(data.proposal)
      setError(!remove && !data.proposal ? 'Nenhuma proposta pendente.' : '')
    } catch (e) {
      setError(String(e))
    }
  }
  function edit(text: string) {
    if (source === text) return
    undo.current = [...undo.current.slice(-49), source]
    redo.current = []
    return change(text)
  }
  function change(text: string) {
    setSource(text)
    try {
      if (text === file?.source && !busy) localStorage.removeItem(key)
      else
        localStorage.setItem(
          key,
          JSON.stringify({ revision: file?.revision, source: text, time: Date.now() }),
        )
      return true
    } catch {
      setError('Rascunho local indisponível. Salve a obra.')
    }
  }
  async function request(mode: 'save' | 'print' | 'html' | 'hosted' | 'zip') {
    setBusy(true)
    setError('')
    try {
      const res = await fetch(url, {
        method: mode === 'save' ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          revision: file?.revision,
          title,
          hosted: mode === 'hosted',
          zip: mode === 'zip' || mode === 'hosted',
          print: mode === 'print',
        }),
      })
      if (res.status === 409)
        throw Error('Outra edição foi salva. Baixe sua fonte e reabra o estúdio para comparar.')
      if ((mode === 'zip' || mode === 'hosted') && res.ok) {
        download(id + (mode === 'hosted' ? '-server' : '') + '.zip', await res.blob())
        return
      }
      const body = await res.json()
      if (!res.ok) throw Error(body.error)
      if (mode === 'save') {
        setFile(body)
        try {
          const raw = localStorage.getItem(key)
          if (raw) {
            const latest = JSON.parse(raw)
            if (latest.source === source) localStorage.removeItem(key)
            else localStorage.setItem(key, JSON.stringify({ ...latest, revision: body.revision }))
          }
        } catch {
          setError('Obra salva. Não foi possível limpar o rascunho local.')
        }
      } else download(id + (mode === 'print' ? '-A5' : '') + '.html', body.html)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  return {
    url,
    source,
    proposal,
    syncVersion,
    review,
    undo: undo.current.length
      ? () => {
          redo.current.push(source)
          change(undo.current.pop()!)
        }
      : undefined,
    redo: redo.current.length
      ? () => {
          undo.current.push(source)
          change(redo.current.pop()!)
        }
      : undefined,
    edit,
    request,
    error,
    busy,
    file,
    drafts,
    skip: () => setDrafts([]),
    resume: (draft: LocalDraft) => {
      if (edit(draft.source)) {
        try {
          removeIfUnchanged(localStorage, draft)
        } catch {
          setError('A cópia anterior foi mantida.')
        }
      }
      setDrafts([])
    },
    discard: (draft: LocalDraft) => {
      try {
        removeIfUnchanged(localStorage, draft)
        setDrafts(drafts.filter((d) => d !== draft))
      } catch {
        setError('Não foi possível limpar o rascunho local.')
      }
    },
  }
}
