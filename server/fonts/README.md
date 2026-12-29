# Fontes incorporadas ao miolo A5

Os arquivos TTF são subconjuntos estáticos latinos gerados para o Ghost Writer, nos pesos regular e negrito e na variante itálica. Cada pasta contém a licença OFL da família. Os nomes internos GWPrint diferenciam os derivados das famílias originais. A geração do PDF usa esses arquivos locais e funciona sem acesso à rede.

| Nome interno | Fonte de origem no repositório Google Fonts |
|---|---|
| GWPrint1 | [Newsreader](https://github.com/google/fonts/tree/main/ofl/newsreader) |
| GWPrint2 | [EB Garamond](https://github.com/google/fonts/tree/main/ofl/ebgaramond) |
| GWPrint3 | [Lora](https://github.com/google/fonts/tree/main/ofl/lora) |
| GWPrint4 | [Merriweather](https://github.com/google/fonts/tree/main/ofl/merriweather) |
| GWPrint5 | [Inter](https://github.com/google/fonts/tree/main/ofl/inter) |

Para atualizar os arquivos, execute `python3 scripts/prepare-print-fonts.py /caminho/google-fonts/ofl` com FontTools instalado. A geração original usou FontTools 4.48.1. Confira as licenças de origem, execute a suíte e revise as provas em PDF após qualquer troca de fontes.
