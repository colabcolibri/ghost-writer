import { useState, type ComponentProps } from 'react'
import { AppConfirmDialog } from '@/components'

type Decision = Omit<ComponentProps<typeof AppConfirmDialog>, 'open' | 'onOpenChange'>

// Keep the action and its original subject together until the author confirms.
export function useStoryConfirmation() {
  const [decision, requestConfirmation] = useState<Decision>()
  const confirmation = decision && (
    <AppConfirmDialog
      {...decision}
      open
      onOpenChange={(open) => {
        if (!open) requestConfirmation(undefined)
      }}
    />
  )
  return { requestConfirmation, confirmation }
}
