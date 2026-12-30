import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compile, paperEdition } from '../narrative/index.ts'

test('print counts repeated prose once even when the raw expansion exceeds 2.5M', () => {
  const choices = Array.from({ length: 100 }, (_, i) => '+ Route ' + i + ' -> b | | n = ' + i)
  const story = compile(
    ['@var n = 0', ':: a', ...choices, ':: b', 'x'.repeat(26000), '@finish'].join('\n'),
  )
  const { sections } = paperEdition(story)
  assert.equal(sections.length, 2)
  assert.equal(sections[0].links.length, 100)
  assert.ok(sections[0].links.every((l) => l.to === 2))
})

test('a later difference keeps otherwise identical cycles distinct', () => {
  const { sections, variants } = paperEdition(
    compile(`@var n = 0
:: a
+ Left -> b
+ Right -> b | | n = 1
:: b
+ Continue -> c
:: c
+ Back -> b
+ Done -> d
:: d
Result {{n}}
@finish`),
  )
  const get = (number: number) => sections[number - 1]
  assert.equal(variants.length, 3)
  for (const [i, link] of sections[0].links.entries()) {
    const b = get(link.to)
    const c = get(b.links[0].to)
    assert.equal(c.links[0].to, b.number)
    assert.equal(get(c.links[1].to).text, 'Result ' + i)
  }
})

test('print preserves independent notes and spent choices across nested calls', () => {
  const { sections } = paperEdition(
    compile(`:: a
* Read -> @call b
+ Finish -> d | | | "One"
+ Finish -> d | | | "Two"
:: b
+ More -> @call c
+ Back -> @return
:: c
+ Back -> @return
:: d
@finish`),
  )
  const get = (n: number) => sections[n - 1]
  const [read, first, second] = sections[0].links
  assert.equal(get(first.to).arrival, 'One')
  assert.equal(get(second.to).arrival, 'Two')
  const b = get(read.to)
  assert.equal(get(get(b.links[0].to).links[0].to).number, b.number)
  assert.deepEqual(get(b.links[1].to).links, [first, second])
})
