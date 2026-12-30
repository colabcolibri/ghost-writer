import { AppDialog, Button } from '@/components'
import {
  BookOpen,
  ClipboardCheck,
  GitFork,
  ListChecks,
  Map,
  PenLine,
  Play,
  BookUp,
} from 'lucide-react'
import learningExample from '../../../examples/o-banco-azul.ghost?raw'
import longExample from '../../../examples/a-frequencia-das-aguas.ghost?raw'
import { templates } from '../../../narrative/presets'
import { example } from '../../../narrative/example'

export function studioSections(en: boolean) {
  return {
    writing: {
      label: en ? 'Write' : 'Escrita',
      icon: PenLine,
      tip: en
        ? 'Write the text of each scene and the choices readers can make. A scene without choices is an ending.'
        : 'Escreva cada cena e ofereça escolhas ao leitor. Uma cena sem escolhas é um final.',
    },
    plot: {
      label: en ? 'Plot' : 'Enredo',
      icon: BookOpen,
      tip: en
        ? 'Outline the story and mark events that every path must include. These notes are for you.'
        : 'Planeje a história e marque os acontecimentos que todas as rotas devem incluir. O leitor não vê essas notas.',
    },
    map: {
      label: en ? 'Map' : 'Mapa',
      icon: Map,
      tip: en
        ? 'Follow the links between scenes. Select a scene to see where readers came from and where they can go.'
        : 'Siga as ligações entre as cenas. Selecione uma cena para ver de onde o leitor veio e para onde pode ir.',
    },
    play: {
      label: en ? 'Play' : 'Jogar',
      icon: Play,
      tip: en
        ? 'Try the current draft as a reader. Go back to test another decision, or edit the scene you are reading.'
        : 'Escolha um caminho ou volte para testar outra decisão. Abra Ferramentas de teste para conferir variáveis e escolhas bloqueadas.',
    },
    audit: {
      label: en ? 'Audit' : 'Auditoria',
      icon: ListChecks,
      tip: en
        ? 'Check which paths were explored and find unreachable scenes, blocked choices and broken rules.'
        : 'Confira quais caminhos foram testados. Investigue cenas inacessíveis, escolhas bloqueadas e falhas nas regras.',
    },
    management: {
      label: en ? 'Review' : 'Revisão',
      icon: ClipboardCheck,
      tip: en
        ? 'Track progress, leave notes and approve scenes. Each review is saved separately from the story.'
        : 'Acompanhe o progresso, anote ajustes e aprove cada cena. A revisão é salva separadamente do texto.',
    },
    publish: {
      label: en ? 'Publish' : 'Publicar',
      icon: BookUp,
      tip: en
        ? 'Preview the game and export a digital reader or check whether it can be printed as numbered passages.'
        : 'Confira a prévia e exporte o leitor digital ou verifique se a história pode virar um livro com passagens numeradas.',
    },
  }
}
export type Panel = keyof ReturnType<typeof studioSections>
export function StudioGuide({ en, close }: { en: boolean; close: () => void }) {
  return (
    <AppDialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title={en ? 'How to create a gamebook' : 'Como criar um livro-jogo'}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4 pb-4 text-sm">
        <p>
          {en
            ? 'A passage is one scene. Give it a title and write as many paragraphs as you like. Readers start at the first scene.'
            : 'Uma passagem é uma cena. Dê um título a ela e escreva quantos parágrafos quiser. A leitura começa pela primeira cena.'}
        </p>
        <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
          <p className="font-serif text-lg">
            {en
              ? 'A letter arrives with no return address.'
              : 'Uma carta sem remetente chega à sua porta.'}
          </p>
          <p className="flex items-center gap-2">
            <GitFork className="size-4 shrink-0" />
            {en ? 'Open the letter → The secret' : 'Abrir a carta → O segredo'}
          </p>
          <p className="flex items-center gap-2">
            <GitFork className="size-4 shrink-0" />
            {en ? 'Take it to the police → The witness' : 'Levar à polícia → A testemunha'}
          </p>
          <p>
            {en
              ? 'Use Add choice twice in the opening scene. Each choice can create its own scene or lead to an existing one.'
              : 'Use “Adicionar escolha” duas vezes na cena inicial. Cada escolha pode criar uma cena ou levar a uma que já existe.'}
          </p>
        </div>
        {Object.values(studioSections(en)).map(({ label, tip, icon: Icon }) => (
          <div key={label} className="flex gap-3">
            <Icon className="mt-1 size-4 shrink-0" />
            <div>
              <strong>{label}</strong>
              <p className="text-muted-foreground">{tip}</p>
            </div>
          </div>
        ))}
        <p>
          {en
            ? 'World and rules is optional. Use it when the story needs to remember choices, objects or points.'
            : 'Universo e regras é opcional. Use essa área se a história precisar lembrar decisões, objetos ou pontos.'}
        </p>
      </div>
    </AppDialog>
  )
}
export function StoryExamples({
  en,
  choose,
  close,
}: {
  en: boolean
  choose: (s: string) => void
  close: () => void
}) {
  const examples = [
    [
      en ? 'The Station' : 'A Estação',
      templates.classic,
      en
        ? 'Start here · simple choices and two endings'
        : 'Para começar · escolhas simples e dois finais',
    ],
    [
      'O banco azul',
      learningExample,
      en ? 'Arrival notes and Markdown' : 'Aprendizados por escolha e Markdown',
    ],
    [
      'A frequência das águas',
      longExample,
      en ? 'Long fiction · 4 endings' : 'Narrativa longa · 4 finais',
    ],
    [
      en ? 'The Last Keeper' : 'O Último Faroleiro',
      example,
      en ? 'Secrets and consequences' : 'Segredos e consequências',
    ],
    [
      en ? 'Shared shop' : 'Loja compartilhada',
      templates.shop,
      en ? 'Inventory and return' : 'Inventário e retorno',
    ],
    [
      en ? 'Investigation' : 'Investigação',
      templates.mystery,
      en ? 'Clues and deadlines' : 'Pistas e prazos',
    ],
    [
      en ? 'Combat' : 'Combate',
      templates.combat,
      en ? 'Dice and survival' : 'Dados e sobrevivência',
    ],
  ]
  return (
    <AppDialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title={en ? 'Playable examples' : 'Modelos jogáveis'}
      description={
        en
          ? 'Open a Portuguese example as a draft. Choose Play to try it or Write to edit it.'
          : 'Abra um modelo como rascunho. Use Jogar para testar e Escrita para adaptar o texto e as escolhas.'
      }
      maxWidthClass="max-w-2xl"
    >
      <div className="grid gap-2 pb-4 sm:grid-cols-2">
        {examples.map(([label, script, detail]) => (
          <Button
            variant="outline"
            aria-label={label}
            key={label}
            className="h-auto min-w-0 flex-col items-start gap-1 whitespace-normal p-3 text-left"
            onClick={() => choose(script)}
          >
            <span>{label}</span>
            <small className="font-normal text-muted-foreground">{detail}</small>
          </Button>
        ))}
      </div>
    </AppDialog>
  )
}
