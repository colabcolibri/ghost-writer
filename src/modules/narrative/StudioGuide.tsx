import { AppDialog, Button } from '@/components'
import { BookOpen, ClipboardCheck, ListChecks, Map, PenLine, Play, BookUp } from 'lucide-react'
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
type GuideProps = {
  en: boolean
  tab: Panel
  go: (panel: Panel) => void
  disabled: (panel: Panel) => boolean
  close: () => void
  history: () => void
  coauthor: () => void
}
export function StudioGuide({ en, tab, go, disabled, close, history, coauthor }: GuideProps) {
  const tabs = studioSections(en)
  const steps: Record<Panel, string> = en
    ? {
        writing:
          'Write the opening, then select Add choice below the text. Give the reader an action, choose a destination and write the next scene. Use Add and stay here to add a second path.',
        plot: 'Write the central question. Link a milestone to the scenes where it can be reached.',
        map: 'Select a scene and follow the incoming and outgoing choices. Open a destination to change it.',
        play: 'Follow one choice, go back and try the other. Check the text and what the reader learns on each route.',
        audit:
          'Open a scene without text or inspect an untested choice. Partial coverage means some paths still need manual checking.',
        management:
          'Select a scene, add an editorial note and save the review. Approve only after testing the paths.',
        publish:
          'Check the digital preview. For a numbered book, check print compatibility before exporting.',
      }
    : {
        writing:
          'Escreva a abertura e clique em “Adicionar escolha” abaixo do texto. Dê uma ação ao leitor, escolha o destino e escreva a próxima cena. Para criar dois caminhos, use “Adicionar e ficar aqui” no primeiro.',
        plot: 'Escreva a pergunta central da história. Vincule cada marco às cenas em que ele pode acontecer.',
        map: 'Selecione uma cena e confira de onde o leitor veio e para onde pode ir. Abra o destino para editar o texto.',
        play: 'Siga uma escolha, volte e teste a outra. Confira o que o leitor descobre em cada caminho.',
        audit:
          'Confira cenas vazias e escolhas sem teste. Em “Teste os finais”, jogue as rotas encontradas. Uma busca parcial deixa caminhos para você verificar manualmente.',
        management:
          'Selecione uma cena, escreva uma nota e salve a revisão. Aprove a cena depois de testar os caminhos.',
        publish:
          'Confira a prévia digital. Para um livro com seções numeradas, verifique a compatibilidade com papel antes de exportar.',
      }
  return (
    <AppDialog
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title={en ? 'Gamebook guide' : 'Guia do livro-jogo'}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5 text-sm pb-3">
        <section className="rounded-xl bg-muted/60 p-4 space-y-2">
          <h3 className="font-semibold">
            {en ? 'You are here · ' : 'Você está em '}
            {tabs[tab].label}
          </h3>
          <p>{steps[tab]}</p>
          {tab === 'writing' && (
            <div className="border-l-2 border-primary/30 pl-3 space-y-1">
              <p className="font-serif text-lg">
                {en
                  ? 'A letter arrives without a return address.'
                  : 'Uma carta sem remetente chega à sua porta.'}
              </p>
              <p>{en ? 'Open the letter → The secret' : 'Abrir a carta → O segredo'}</p>
              <p>{en ? 'Take it to the police → The witness' : 'Levar à polícia → A testemunha'}</p>
            </div>
          )}
        </section>
        <section>
          <h3 className="font-semibold mb-2">{en ? 'Explore the studio' : 'Explore o estúdio'}</h3>
          {disabled('map') && (
            <p className="text-xs mb-3">
              {en
                ? 'Write a valid opening to enable all tools.'
                : 'Escreva a abertura e corrija os erros indicados para liberar as outras etapas.'}
            </p>
          )}
          {(Object.keys(tabs) as Panel[]).map((key) => {
            const { icon: Icon, label } = tabs[key]
            return (
              <div key={key} className="flex flex-wrap items-start gap-2 border-t py-2">
                <Button
                  className="justify-start w-32"
                  variant="ghost"
                  size="sm"
                  disabled={disabled(key)}
                  onClick={() => go(key)}
                >
                  <Icon />
                  {label}
                </Button>
                <p className="flex-1 basis-52 text-muted-foreground">{tabs[key].tip}</p>
              </div>
            )
          })}
        </section>
        <section className="border-t pt-4 space-y-2">
          <h3 className="font-semibold">
            {en ? 'Saving and working with AI' : 'Salvamento e coautoria'}
          </h3>
          <p>
            {en
              ? 'Visual edits save automatically when the story is valid. Check for Saved. Imports and restored copies require Save. Compare previous texts in Versions.'
              : 'Na edição visual, a história válida é salva automaticamente. Aguarde “Salvo”. Importações e cópias recuperadas exigem Salvar. Compare textos anteriores em Versões.'}
          </p>
          <p>
            {en
              ? 'Select text and click Quote selection, or choose scenes in chat. Ask for feedback, a proposal to review or a direct edit. Only a proposal needs your acceptance.'
              : 'Selecione o texto e clique em Citar trecho ou use Escolher cenas no chat. Peça uma opinião, uma proposta para revisar ou uma edição direta. Só a proposta exige aceite.'}
          </p>
          <p>
            {en
              ? 'Characters, threads and research are in the book sidebar. Use World and rules to track points and decisions.'
              : 'Elenco, fios e pesquisas ficam na barra lateral do livro. Abra Universo e regras na lista de cenas para guardar pontos e decisões.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={history}>
              {en ? 'View versions' : 'Ver versões'}
            </Button>
            <Button size="sm" variant="outline" onClick={coauthor}>
              {en ? 'Ask AI' : 'Pedir à IA'}
            </Button>
          </div>
        </section>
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
