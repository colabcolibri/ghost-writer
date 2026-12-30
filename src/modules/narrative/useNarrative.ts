import { resumableDraft, draftsFor, removeIfUnchanged, type LocalDraft } from './drafts'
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
type EditState = { source: string; proposalId?: string; restored: boolean }
type FileState = { source: string; revision: string; snapshotHash?:string; gitWarning?:string }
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
  const [editingId, setEditingId] = useState<string>()
  const [restored, setRestored] = useState(false)
  const [proposal, suggest] = useState<Suggestion>()
  const undo = useRef<EditState[]>([]),
    redo = useRef<EditState[]>([])
  const [attempt, retry] = useState(0)
  const [file, setFile] = useState<FileState>()
  const [source, setSource] = useState('')
  const [drafts, setDrafts] = useState<LocalDraft[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const editingProposal =
    !!proposal && proposal.id === editingId && file?.revision === proposal.revision
  function storeCopy(text: string, revision: string, proposalId?: string) {
    localStorage.setItem(
      key,
      JSON.stringify({ revision, proposalId, source: text, time: Date.now() }),
    )
    try {
      sessionStorage.setItem(prefix, key)
    } catch {
      /* still accessible in recovery */
    }
  }
  useEffect(() => {
    const abort = new AbortController()
    fetch(url, { signal: abort.signal })
      .then(async (res) => {
        if (!res.ok) throw Error(res.statusText)
        const data: FileState & { proposal?: Suggestion } = await res.json()
        if (abort.signal.aborted) return
        suggest(data.proposal)
        setFile(data)
        setSource(data.source)
        try {
          const found = draftsFor(localStorage, prefix, data.source)
          setDrafts(found.drafts)
          let previous: string | null = null
          try {
            previous = sessionStorage.getItem(prefix)
          } catch {
            /* manual recovery only */
          }
          const draft = resumableDraft(found.drafts, previous, data.revision, data.proposal?.source)
          if (draft && !found.damaged) {
            storeCopy(draft.source, data.revision, draft.proposalId)
            setEditingId(draft.proposalId)
            if (draft.key !== key) removeIfUnchanged(localStorage, draft)
            undo.current = [{ source: data.source, restored: false }]
            setSource(draft.source)
            setRestored(true)
            setDrafts(found.drafts.filter((d) => d !== draft))
          }
          if (found.damaged)
            setError(
              en
                ? 'One browser copy is unreadable.'
                : 'Não foi possível ler uma das cópias deste navegador.',
            )
        } catch {
          setError('Não foi possível ler o rascunho local.')
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(String(e))
      })
    return () => abort.abort()
  }, [url, prefix, attempt])
  const [syncVersion, synced] = useState(0)
  const current = useRef({ file, protected: false })
  useLayoutEffect(() => {
    current.current = {
      file,
      protected: busy || pendingReview || source !== file?.source,
    }
  }, [file, source, busy, pendingReview])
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
  async function accept(withEdits = false) {
    if (
      !proposal ||
      !file ||
      busy ||
      pendingReview ||
      (withEdits ? !editingProposal : source !== file.source && source !== proposal.source)
    )
      return false
    setBusy(true)
    setError('')
    try {
      const response = await fetch(
        url + (withEdits ? '?acceptEdited=' : '?accept=') + encodeURIComponent(proposal.id),
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revision: file.revision, edited: withEdits ? source : undefined }),
        },
      )
      if (response.status === 409)
        throw Error(
          en
            ? 'The proposal or book changed. Reload to compare.'
            : 'A proposta ou a obra mudou. Reabra para comparar as versões.',
        )
      if (!response.ok)
        throw Error(
          en
            ? 'Could not save. Reload to verify.'
            : 'Falha ao salvar. Reabra para conferir a versão salva.',
        )
      const saved: FileState = await response.json()
      setFile(saved)
      if (!withEdits) setSource(saved.source)
      setEditingId(undefined)
      setRestored(false)
      suggest(undefined)
      synced((v) => v + 1)
      undo.current = []
      redo.current = []
      afterSave(saved)
      return true
    } catch (e) {
      setError(String(e))
      return false
    } finally {
      setBusy(false)
    }
  }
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
      setError(
        !remove && !data.proposal
          ? en
            ? 'No pending proposal.'
            : 'Nenhuma proposta pendente.'
          : '',
      )
      return data.proposal?.id as string | undefined
    } catch (e) {
      setError(String(e))
    }
  }
  const snapshot = { source, proposalId: editingId, restored }
  function edit(text: string, fromProposal?: string) {
    if (source === text) return
    undo.current = [...undo.current.slice(-49), snapshot]
    redo.current = []
    return change(text, fromProposal ?? editingId)
  }
  function change(text: string, fromProposal?: string) {
    setEditingId(text === file?.source ? undefined : fromProposal)
    setSource(text)
    try {
      if (text === file?.source && !busy) {
        setRestored(false)
        localStorage.removeItem(key)
      } else if (file) storeCopy(text, file.revision, fromProposal)
      return true
    } catch {
      setError('Rascunho local indisponível. Salve a obra.')
    }
  }
  function afterSave(saved: FileState) {
    try {
      const latest = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (!latest) return
      if (latest.source === saved.source) localStorage.removeItem(key)
      else storeCopy(latest.source, saved.revision)
    } catch {
      setError(
        en
          ? 'Saved. Browser copy could not be updated.'
          : 'Livro salvo. Não foi possível atualizar a cópia local.',
      )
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
        setRestored(false)
        setEditingId(undefined)
        afterSave(body)
      } else download(id + (mode === 'print' ? '-A5' : '') + '.html', body.html)
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }
  return {
    url,
    retry: () => {
      setError('')
      retry((n) => n + 1)
    },
    source,
    proposal,
    accept,
    syncVersion,
    review,
    undo: undo.current.length
      ? () => {
          redo.current.push(snapshot)
          const state = undo.current.pop()!
          setRestored(state.restored)
          change(state.source, state.proposalId)
        }
      : undefined,
    redo: redo.current.length
      ? () => {
          undo.current.push(snapshot)
          const state = redo.current.pop()!
          setRestored(state.restored)
          change(state.source, state.proposalId)
        }
      : undefined,
    edit,
    preview(text: string, proposalId?: string) {
      if (text === source) return
      edit(text, proposalId)
      setRestored(text !== file?.source)
    },
    request,
    error,
    busy,
    file,
    drafts: drafts.filter((d) => d.source !== file?.source),
    restored,
    editingProposal,
    resume: (draft: LocalDraft) => {
      if (!file || busy || pendingReview || source !== file.source) return
      if (edit(draft.source, draft.proposalId)) {
        setRestored(true)
        try {
          removeIfUnchanged(localStorage, draft)
          setDrafts((found) => found.filter((d) => d !== draft))
        } catch {
          setError(en ? 'Previous copy retained.' : 'A cópia anterior foi mantida.')
        }
      }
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
