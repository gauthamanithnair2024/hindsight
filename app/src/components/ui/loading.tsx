import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent } from "@/components/ui/card"
import { cva, type VariantProps } from "class-variance-authority"
import TetrisLoading from "@/components/ui/tetris-loader"

// Spinner component for loading states
const Spinner = ({ className }: { className?: string }) => (
  <div className={cn("animate-spin rounded-full border-2 border-current border-t-transparent", className)} />
)

// Loading variants configuration
const loadingVariants = cva(
  "flex items-center justify-center",
  {
    variants: {
      variant: {
        "full-page": "fixed inset-0 w-full h-full bg-background/95 backdrop-blur-sm z-50 flex items-center justify-center",
        "page-section": "min-h-[400px] w-full",
        "inline": "py-8",
        "compact": "py-4",
        "overlay": "absolute inset-0 bg-background/80 backdrop-blur-sm z-50",
        "page-with-sidebar": "min-h-screen flex w-full",
        "centered": "flex items-center justify-center h-screen w-full",
      },
      size: {
        sm: "text-sm",
        md: "text-base",
        lg: "text-lg",
      }
    },
    defaultVariants: {
      variant: "inline",
      size: "md"
    }
  }
)

interface LoadingSpinnerProps extends VariantProps<typeof loadingVariants> {
  message?: string
  className?: string
  showSpinner?: boolean
  withSidebar?: boolean
}

// Main loading component with spinner
export function LoadingSpinner({ 
  variant, 
  size, 
  message = "Loading...", 
  className,
  showSpinner = true,
  withSidebar = false
}: LoadingSpinnerProps) {
  const spinnerSizes = {
    sm: "h-4 w-4",
    md: "h-8 w-8", 
    lg: "h-12 w-12"
  }

  const isFullPage = variant === "full-page"
  const isPageWithSidebar = variant === "page-with-sidebar"

  // For pages with sidebar, use the standard layout
  if (isPageWithSidebar) {
    return (
      <div className={cn("min-h-screen flex w-full", className)}>
        <div className="flex items-center justify-center h-screen w-full">
          <TetrisLoading size="sm" speed="fast" loadingText={message} />
        </div>
      </div>
    )
  }

  return (
    <div className={cn(loadingVariants({ variant, size }), className)}>
      {isFullPage && (
        <div className="absolute inset-0 bg-background" />
      )}
      <div className="relative z-10">
        <TetrisLoading size="sm" speed="fast" loadingText={message} />
      </div>
    </div>
  )
}

// Page Loading Component - Standardized for all pages
export function PageLoading({ 
  message = "Loading...", 
  withSidebar = true,
  className 
}: { 
  message?: string
  withSidebar?: boolean
  className?: string 
}) {
  if (withSidebar) {
    return (
      <div className={cn("min-h-screen flex w-full", className)}>
        <div className="flex items-center justify-center h-screen w-full">
          <TetrisLoading size="sm" speed="fast" loadingText={message} />
        </div>
      </div>
    )
  }

  return (
    <LoadingSpinner 
      variant="centered" 
      size="lg" 
      message={message}
      className={className}
    />
  )
}

// Admin Page Loading Component - For admin pages with sidebar
export function AdminPageLoading({ 
  message = "Loading...", 
  className 
}: { 
  message?: string
  className?: string 
}) {
  return (
    <div className={cn("min-h-screen flex w-full", className)}>
      <div className="flex items-center justify-center h-screen w-full">
        <TetrisLoading size="sm" speed="fast" loadingText={message} />
      </div>
    </div>
  )
}

// Skeleton loaders for different contexts
export function AccountCardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-2">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="glass-card border-white/10">
          <CardContent className="p-4">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-8 flex-1" />
                <Skeleton className="h-8 flex-1" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function TableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-4">
      {/* Table header skeleton */}
      <div className="flex gap-4 pb-2 border-b">
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton key={i} className="h-4 flex-1" />
        ))}
      </div>
      
      {/* Table rows skeleton */}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-4 py-3 border-b border-border/50">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <div key={colIndex} className="flex-1">
              <Skeleton 
                className="h-4" 
                style={{ width: `${Math.random() * 40 + 60}%` }} 
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function CardListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="h-10 w-24" />
            </div>
            <Skeleton className="h-4 w-full" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-16" />
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-6 w-14" />
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

// Loading states for forms
export function FormSkeleton() {
  return (
    <div className="space-y-6 max-w-md mx-auto">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-20 w-full" />
      </div>
      <Skeleton className="h-10 w-full" />
    </div>
  )
}

// Button loading state
export function ButtonSpinner({ className }: { className?: string }) {
  return (
    <Spinner className={cn("h-4 w-4 border-current border-t-transparent", className)} />
  )
}

// Export all loading components
export { Spinner }
export default LoadingSpinner