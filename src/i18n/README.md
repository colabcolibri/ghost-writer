# Padrão Oficial de Internacionalização (i18n)

Todo texto de interface exibido ao usuário no **Ateliê de Livros** deve ser internacionalizado — **nunca hardcoded** diretamente nos componentes React.

## Regras

1. **Dicionários estáticos em `src/i18n/locales/`**
   - `pt-BR.ts` é a fonte canônica de chaves (`TranslationDict`).
   - `en.ts` (e quaisquer novos idiomas) implementam `TranslationDict` para garantir em tempo de compilação TypeScript que nenhuma chave esteja faltando.
2. **Consumo nos componentes**
   - Use `const { t, locale, setLocale } = useI18n()` dentro dos componentes.
   - Para interpolação de variáveis, use `t('chave', { nome: valor })` com placeholders `{nome}`.
3. **Compatibilidade estática (GitHub Pages)**
   - Os dicionários são empacotados no bundle do Vite (sem chamadas a backend), e o idioma selecionado é persistido em `localStorage` (`atelie:locale`) com detecção inicial via `navigator.language`.
4. **Seletor de idioma**
   - Use `<AppLanguageToggle />` nos cabeçalhos principais (Home pública, Leitor online, Biblioteca e Estúdio).
