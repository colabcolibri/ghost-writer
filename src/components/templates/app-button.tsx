import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'

export interface AppButtonProps extends ButtonProps {
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
}

export function AppButton({
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  children,
  ...props
}: AppButtonProps) {
  return (
    <Button disabled={disabled || loading} {...props}>
      {loading ? <Loader2 className="size-4 animate-spin" /> : leftIcon}
      {children}
      {!loading && rightIcon}
    </Button>
  )
}
