import test from 'node:test'
import assert from 'node:assert/strict'
import { resumePrompt } from '../src/modules/agent/conversation.ts'
import { catalogSearch } from '../src/lib/catalog-search.ts'
import { journal, forget, recover } from '../src/lib/draft-journal.ts'

test('context fallback skips traces and limits past turns, preserving current prompt', () => {
  const past = Array.from({ length: 10 }, (_, i) => ({
    role: 'assistant',
    content: 'x'.repeat(800) + i,
    tools: ['hidden'],
  }))
  const prompt = resumePrompt('Agora', [...past, { role: 'tool', content: 'hidden' }], true)
  assert.ok(prompt.endsWith('Agora') && prompt.length < 2100)
  assert.doesNotMatch(prompt, /hidden|xx5/)
  assert.match(prompt, /xx6/)
  assert.equal(resumePrompt('Agora', past, false), 'Agora')
})
test('catalog terms across fields and accents', () => {
  assert.ok(catalogSearch('sao ara')('São Paulo', ['Arara']))
  assert.ok(!catalogSearch('sao rio')('São Paulo'))
})
test('only clear acknowledged revision in same book', () => {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      setItem: (k: string, v: string) => data.set(k, v),
      getItem: (k: string) => data.get(k),
      removeItem: (k: string) => data.delete(k),
      key: (i: number) => Array.from(data.keys())[i],
      get length() {
        return data.size
      },
    },
  })
  const first = journal('a', '1', 'ch', 'first')
  const last = journal('a', '1', 'ch', 'last')
  forget(first)
  assert.deepEqual(recover('a', '1', { ch: 'old' }), [last])
  assert.deepEqual(recover('a', '2', { ch: 'old' }), [])
  assert.deepEqual(recover('a', '1', { ch: 'last' }), [])
  assert.equal(data.size, 0)
})

test('fallback retrieves older relevant author guidance without replaying assistant/tool history',()=>{
  const past=[
    {role:'user',content:'Manter a repetição em Farol'},
    {role:'assistant',content:'Farol draft discarded'},
    {role:'user',content:'Farol cancelled',error:true},
    {role:'user',content:'Unrelated'},
    ...Array.from({length:4},()=>({role:'assistant',content:'Recent'}))
  ]
  const result=resumePrompt('Voltar ao farol',past,true)
  assert.match(result,/repetição/)
  assert.doesNotMatch(result,/discarded|cancelled|Unrelated/)
  assert.equal(resumePrompt('Voltar ao farol',past,false),'Voltar ao farol')
})
