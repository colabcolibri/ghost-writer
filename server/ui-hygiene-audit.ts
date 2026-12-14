import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  assertUiHygiene,
  auditUiHygiene,
  writeUiHygieneBaseline,
  type AuditUiHygieneOptions,
  type UiHygieneAuditResult,
} from '@ghost/engine'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WRITER_ROOT = path.resolve(__dirname, '..')
const BASELINE_FILE = path.join(__dirname, 'ui-hygiene-baseline.json')

const WRITER_AUDIT_OPTIONS: AuditUiHygieneOptions = {
  rootDir: WRITER_ROOT,
  srcDir: path.join(WRITER_ROOT, 'src'),
  baselineFile: BASELINE_FILE,
  allowedLiterals: ['Ghost', 'Writer', 'Ghost Writer', 'Ghost Writer (GW)', 'GW', 'GW Mascot'],
  i18nFixHint: 'Adicione a chave em `src/i18n/locales/{pt-BR,en}.ts` e use `t("chave")` de `useI18n()`.',
}

export function runWriterUiHygieneAudit(
  overrides: Partial<AuditUiHygieneOptions> = {},
): UiHygieneAuditResult {
  return auditUiHygiene({
    ...WRITER_AUDIT_OPTIONS,
    ...overrides,
  })
}

const isDirectCli =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isDirectCli) {
  const shouldUpdateBaseline = process.argv.includes('--update-baseline')
  try {
    if (shouldUpdateBaseline) {
      const raw = auditUiHygiene({
        ...WRITER_AUDIT_OPTIONS,
        baselineFile: undefined,
      })
      writeUiHygieneBaseline(BASELINE_FILE, raw.issues)
      console.log(
        `[ghost-writer] Updated UI hygiene baseline: ${raw.issues.length} legacy item(s) across ${raw.filesScanned} TSX files → server/ui-hygiene-baseline.json`,
      )
    } else {
      assertUiHygiene({
        ...WRITER_AUDIT_OPTIONS,
        appLabel: 'GHOST WRITER',
      })
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err))
    process.exit(1)
  }
}
