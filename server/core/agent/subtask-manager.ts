import {
  spawnSubtask as coreSpawnSubtask,
  type SpawnSubtaskInput,
} from '@ghost/engine'
import { resolveScopedAgentEnv } from './runtime-manager.ts'

export {
  cancelSubtask,
  consumePendingInboxForThread,
  deleteSubtask,
  finalizeNativeSubagentsForRun,
  getSubtask,
  listSubtasks,
  recordNativeSubagentEvent,
  type NativeSubagentEventInput,
  type SpawnSubtaskInput,
} from '@ghost/engine'

export async function spawnSubtask(input: SpawnSubtaskInput) {
  return coreSpawnSubtask({
    ...input,
    resolveScope: input.resolveScope ?? resolveScopedAgentEnv,
  })
}
