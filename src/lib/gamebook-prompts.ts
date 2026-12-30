export function gamebookPrompts(en: boolean) {
  return en
    ? [
        [
          'Plan the story',
          'Plan the gamebook with me. Connect the premise, audience, characters or concepts, acts and endings. Show the cost and delayed consequence of each key choice. Reply in chat only. Do not edit or create a proposal.',
        ],
        [
          'Develop the scene',
          'Prepare a proposal for review in Writer without saving the book. Write a full literary scene with dialogue, sensory detail and an earned decision. Check what each character can know on every incoming route. Preserve the author’s voice.',
        ],
        [
          'Teach through story',
          'Prepare a proposal for review in Writer without saving the book. Identify what the reader should understand. Check the book’s sources and propose a scene that lets them apply it and discover the consequences. If helpful, propose a short Markdown arrival note for one decision and replay both paths into the scene. Flag missing evidence.',
        ],
        [
          'Test the routes',
          'Compare two routes with a shared destination, trace who knows what and check the endings, tests and print compatibility. Cite passage IDs. Report only.',
        ],
      ]
    : [
        [
          'Planejar a obra',
          'Planeje comigo este livro-jogo. Relacione premissa, público, personagens ou conceitos, atos e desfechos. Mostre o custo e a consequência tardia de cada decisão central. Responda só na conversa, sem editar nem criar proposta.',
        ],
        [
          'Desenvolver a cena',
          'Prepare uma proposta para eu revisar no Writer, sem salvar no livro. Escreva uma cena literária completa, com ação, detalhes sensoriais e diálogo com subtexto. Preserve minha voz. Confira o que cada personagem pode saber em cada rota e deixe a decisão surgir do conflito.',
        ],
        [
          'Ensinar pela história',
          'Prepare uma proposta para eu revisar no Writer, sem salvar no livro. Identifique o que o leitor precisa compreender. Confira as fontes da obra e proponha uma cena em que ele possa aplicar o conteúdo e descobrir as consequências. Se fizer sentido, proponha uma nota de chegada curta em Markdown e teste as duas rotas que chegam à cena. Sinalize lacunas nas fontes.',
        ],
        [
          'Testar as rotas',
          'Compare duas rotas que convergem. Confira quem sabe o quê, finais, testes e compatibilidade com papel. Cite IDs e escolhas reproduzíveis. Entregue só o diagnóstico.',
        ],
      ]
}
