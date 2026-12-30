import type { HomeInfo, HomeUsedBytesUnit } from '@/api/home'
import { ChartAreaInteractive } from '@/components/chart-area-interactive'
import { cn } from '@/lib/utils'

type ChartStorageGrowthProps = {
  className?: string
  unit: HomeUsedBytesUnit
  onUnitChange: (unit: HomeUsedBytesUnit) => void
  timeRange: string
  onTimeRangeChange: (range: string) => void
  homeData?: HomeInfo
  isLoading?: boolean
  isError?: boolean
}

export function ChartStorageGrowth({
  className,
  unit,
  onUnitChange,
  timeRange,
  onTimeRangeChange,
  homeData,
  isLoading,
  isError,
}: ChartStorageGrowthProps) {
  return (
    <ChartAreaInteractive
      unit={unit}
      onUnitChange={onUnitChange}
      timeRange={timeRange}
      onTimeRangeChange={onTimeRangeChange}
      homeData={homeData}
      isLoading={isLoading}
      isError={isError}
      className={cn('h-full min-h-0', className)}
    />
  )
}
