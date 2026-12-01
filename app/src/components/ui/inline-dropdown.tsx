'use client'

// Full credits to: https://github.com/haaarshsingh
// Adapted: replaced react-icons with lucide-react

import { cn } from '@/lib/utils'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type FC, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ArrowDownUp,
  Zap,
  Check,
  CloudUpload,
  CopyPlus,
  Pencil,
  Settings,
  Trash2,
  X,
} from 'lucide-react'

interface InlineDropdownItemProps {
  children: ReactNode
  icon?: ReactNode
  onClick?: () => void
  className?: string
  variant?: 'default' | 'destructive'
}

export const InlineDropdownItem: FC<InlineDropdownItemProps> = ({
  children,
  icon,
  onClick,
  className,
  variant = 'default',
}) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors',
        variant === 'default' && 'text-muted-foreground hover:bg-accent hover:text-foreground',
        variant === 'destructive' && 'text-destructive hover:bg-destructive/10',
        className
      )}
    >
      {children}
      {icon && <span className="ml-auto">{icon}</span>}
    </button>
  )
}

interface InlineDropdownSeparatorProps {
  className?: string
}

export const InlineDropdownSeparator: FC<InlineDropdownSeparatorProps> = ({ className }) => (
  <div className={cn('my-1 h-px bg-border', className)} />
)

interface HoldToConfirmButtonProps {
  children: ReactNode
  onConfirm: () => void
  holdDuration?: number
  className?: string
}

export const HoldToConfirmButton: FC<HoldToConfirmButtonProps> = ({
  children,
  onConfirm,
  holdDuration = 1000,
  className,
}) => {
  const [holding, setHolding] = useState(false)
  const [elapsedTime, setElapsedTime] = useState(0)

  const handleStart = () => setHolding(true)
  const handleEnd = () => {
    setHolding(false)
    setElapsedTime(0)
  }

  useEffect(() => {
    let timer: NodeJS.Timeout | undefined

    if (holding) {
      timer = setInterval(() => {
        setElapsedTime((prev) => {
          const next = Math.min(prev + 100, holdDuration)
          if (next >= holdDuration) {
            onConfirm()
            setHolding(false)
            return 0
          }
          return next
        })
      }, 100)
    }

    return () => clearInterval(timer)
  }, [holding, holdDuration, onConfirm])

  const widthPercentage = (elapsedTime / holdDuration) * 100

  return (
    <button
      onMouseDown={handleStart}
      onMouseUp={handleEnd}
      onMouseLeave={handleEnd}
      onTouchStart={handleStart}
      onTouchEnd={handleEnd}
      className={cn(
        'relative flex w-full items-center gap-2 overflow-hidden rounded-lg px-2 py-1.5 text-sm text-destructive transition-colors hover:bg-destructive/10',
        className
      )}
    >
      <AnimatePresence mode="wait">
        {holding ? (
          <motion.span
            key="holding"
            initial={{ opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            className="flex items-center gap-2"
          >
            Hold to Confirm
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            className="flex items-center gap-2"
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
      <Trash2 className="ml-auto h-4 w-4" />
      <div className="absolute bottom-0 left-0 h-0.5 w-full bg-transparent">
        <motion.div
          className="h-full bg-destructive"
          animate={{ width: `${widthPercentage}%` }}
          transition={{ ease: 'linear' }}
        />
      </div>
    </button>
  )
}

interface FavoriteToggleProps {
  isFavorite: boolean
  onToggle: () => void
  className?: string
}

export const FavoriteToggle: FC<FavoriteToggleProps> = ({
  isFavorite,
  onToggle,
  className,
}) => {
  const [animating, setAnimating] = useState(false)

  useEffect(() => {
    if (animating) setTimeout(() => setAnimating(false), 100)
  }, [animating])

  return (
    <button
      onClick={() => {
        onToggle()
        setAnimating(true)
      }}
      className={cn(
        'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-accent',
        className
      )}
    >
      <AnimatePresence mode="wait">
        {isFavorite ? (
          <motion.span
            key="remove"
            initial={{ opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            className="text-muted-foreground"
          >
            Remove Favorite
          </motion.span>
        ) : (
          <motion.span
            key="add"
            initial={{ opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            className="text-muted-foreground"
          >
            Add Favorite
          </motion.span>
        )}
      </AnimatePresence>
      <motion.div
        animate={animating ? { scale: [1, 1.3, 1] } : {}}
        transition={{ duration: 0.15 }}
      >
        <Zap
          className={cn(
            'h-4 w-4 transition-colors',
            isFavorite ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground'
          )}
        />
      </motion.div>
    </button>
  )
}

interface InlineEditItemProps {
  value: string
  onSave: (value: string) => void
  className?: string
}

export const InlineEditItem: FC<InlineEditItemProps> = ({
  value,
  onSave,
  className,
}) => {
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(value)
  const ref = useRef<HTMLInputElement>(null)

  return (
    <div className={cn('rounded-lg', className)}>
      <AnimatePresence mode="wait">
        {editing ? (
          <motion.div
            key="editing"
            initial={{ opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            className="flex items-center gap-1 px-2 py-1.5"
          >
            <input
              ref={ref}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="flex-1 bg-transparent text-sm text-foreground outline-none"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onSave(editValue)
                  setEditing(false)
                }
                if (e.key === 'Escape') setEditing(false)
              }}
            />
            <div className="flex gap-1">
              <button
                onClick={() => {
                  onSave(editValue)
                  setEditing(false)
                }}
                className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setEditing(false)}
                className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.button
            key="display"
            initial={{ opacity: 0, filter: 'blur(4px)' }}
            animate={{ opacity: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            onClick={() => {
              setEditing(true)
              setTimeout(() => ref.current?.focus(), 100)
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            Edit Name
            <Pencil className="ml-auto h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}

// Demo component matching original
export const Component = () => {
  const [favorite, setFavorite] = useState(false)

  return (
    <div className="w-56 rounded-xl border border-border bg-popover p-1 shadow-lg">
      <FavoriteToggle
        isFavorite={favorite}
        onToggle={() => setFavorite(!favorite)}
      />
      <InlineEditItem
        value="My Project"
        onSave={(val) => console.log('Saved:', val)}
      />
      <InlineDropdownSeparator />
      <InlineDropdownItem icon={<CloudUpload className="h-4 w-4" />}>
        New Deployment
      </InlineDropdownItem>
      <InlineDropdownItem icon={<CopyPlus className="h-4 w-4" />}>
        Duplicate
      </InlineDropdownItem>
      <InlineDropdownItem icon={<ArrowUpRight className="h-4 w-4" />}>
        Analytics
      </InlineDropdownItem>
      <InlineDropdownItem icon={<ArrowDownUp className="h-4 w-4" />}>
        Transfer Project
      </InlineDropdownItem>
      <InlineDropdownItem icon={<Settings className="h-4 w-4" />}>
        Project Settings
      </InlineDropdownItem>
      <InlineDropdownSeparator />
      <HoldToConfirmButton onConfirm={() => console.log('Deleted!')}>
        <Trash2 className="h-4 w-4" />
        Delete Project
      </HoldToConfirmButton>
    </div>
  )
}
