import { Help } from './Help'
import { Button } from '@/components'
export const rules: Record<string, string[]> = {
  '@lang': ['Idioma', 'Código de idioma'],
  '@theme': ['Tema', 'Tema inicial'],
  '@art': ['Ilustração', 'Arquivo'],
  '@test': ['Teste', 'Nome', 'Semente', 'Escolhas', 'Destino', 'Condição'],
  '@var': ['Variável', 'nome = 0'],
  '@set': ['Coleção', 'itens = []'],
  '@local': ['Variável local', 'nome = false'],
  '@stat': ['Ficha', 'Variável', 'Nome na ficha'],
  '@plot': ['Enredo', 'Premissa ou arco'],
  '@event': ['Evento', 'ID', 'Condição', 'Efeitos'],
  '@every': ['Evento recorrente', 'ID', 'Condição', 'Efeitos'],
  '@goal': ['Marco', 'ID', 'Passagens', 'Descrição'],
  '@expect': ['Continuidade', 'Passagem', 'Condição', 'Descrição'],
  '@legacy': ['Legado', 'Variáveis'],
  '@act': ['Ato', 'Título do ato'],
  '@do': ['Entrada', 'Efeitos'],
  '@accept': ['Edição anterior', 'Código da edição'],
  '@audio': ['Trilha', 'Arquivo MP3 ou OGG'],
}

const explanations: Record<string, [string, string]> = {
  '@var': [
    'Guarda uma informação durante toda a partida. Use moedas = 3, chave = false ou nome = "Ana".',
    'Store a value for the whole game, e.g. coins = 3.',
  ],
  '@set': [
    'Crie itens = [] para um inventário sem repetições. Use itens += "chave" para guardar e itens has "chave" para conferir.',
    'Create bag = [] for unique items. Add with bag += "key".',
  ],
  '@local': [
    'Valor que recomeça a cada chamada. Ao retornar, o valor anterior é restaurado.',
    'Reset on each call and restore on return.',
  ],
  '@stat': [
    'Exibe um valor já criado na ficha do leitor. Informe o nome da variável e um rótulo legível.',
    'Show a declared variable on the reader sheet.',
  ],
  '@plot': [
    'Registre a premissa ou o arco que deve orientar a escrita. É uma nota editorial.',
    'Describe a premise or arc for the author.',
  ],
  '@event': [
    'Dispara uma vez quando a condição se torna verdadeira. Exemplo: chuva | dia >= 3 | molhado = true',
    'Run once when the condition is met.',
  ],
  '@every': [
    'Pode disparar uma vez por chegada. Exemplo: tempo | dia < 30 | dia += 1',
    'Run once per arrival when the condition holds.',
  ],
  '@goal': [
    'A auditoria verifica se o leitor passou por pelo menos um dos IDs de passagem indicados. Separe as alternativas com vírgula.',
    'Audit whether a path visited any of the listed passage IDs.',
  ],
  '@expect': [
    'Define o que deve ser verdade ao chegar a uma passagem. Também pode ser criada na aba Enredo.',
    'Check a condition on arrival. Also available in Plot.',
  ],
  '@legacy': [
    'Liste as variáveis globais que o leitor pode levar para outra partida. Separe com vírgulas.',
    'List global variables to keep when starting another game.',
  ],
  '@accept': [
    'Cole o código da edição anterior, disponível em Partidas no leitor, para permitir a importação de rotas compatíveis.',
    'Paste an earlier edition code to allow compatible saves.',
  ],
  '@audio': [
    'Informe um arquivo da pasta assets da obra, como mar.mp3. O leitor inicia a reprodução.',
    'Use a file in the assets folder, such as sea.mp3.',
  ],
  '@act': [
    'Aplica o título à passagem atual e às seguintes até o próximo ato.',
    'Group this passage and the following ones into an act.',
  ],
  '@do': [
    'Efeitos executados na chegada. Separe alterações com ponto e vírgula ou vírgula.',
    'Apply effects on entry. Separate effects with semicolons or commas.',
  ],
}
export function RuleHint({ kind, en }: { kind: string; en: boolean }) {
  const hint = explanations[kind]
  return hint ? <Help label={en ? kind : rules[kind][0]} text={hint[en ? 1 : 0]} /> : null
}
export const groups: [string, string, string[]][] = [
  ['Enredo e continuidade', 'Plot and continuity', ['@plot', '@goal', '@expect']],
  ['Memória e ficha', 'Memory and stats', ['@var', '@set', '@stat', '@local']],
  ['Eventos', 'Events', ['@event', '@every']],
  ['Edição digital', 'Digital edition', ['@legacy', '@accept', '@audio']],
]
export function RuleMenu({ en, insert }: { en: boolean; insert: (kind: string) => void }) {
  return (
    <div className="grid gap-3 @xl:grid-cols-2">
      {groups.map(([pt, english, items]) => (
        <div key={pt} className="space-y-2 rounded-lg border p-3">
          <h3 className="text-sm font-medium">{en ? english : pt}</h3>
          <div className="flex flex-wrap gap-x-3 gap-y-2">
            {items.map((kind) => (
              <div key={kind} className="flex items-center">
                <Button variant="outline" size="sm" onClick={() => insert(kind)}>
                  {en ? kind : rules[kind][0]}
                </Button>
                <RuleHint kind={kind} en={en} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
