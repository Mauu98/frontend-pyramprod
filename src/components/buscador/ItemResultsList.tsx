import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'
import { isRecipeSegment, segmentOf, type ItemSearchEntry } from '@/lib/item-search'

const ROW_HEIGHT = 40
const VIEWPORT_HEIGHT = 470
const OVERSCAN = 8

const END_THRESHOLD_ROWS = 10

/**
 * Windowed list of "code : name" rows: only the visible slice is rendered, so thousands of items stay light.
 * `onEndReached` fires when the user scrolls near the last loaded row; `resetKey` changes with every new search
 * so the list goes back to the top (appending a page keeps the scroll position).
 */
export function ItemResultsList({ items, selectedId, onSelect, resetKey, hasMore, loadingMore, loadMoreFailed, onEndReached, emptyMessage }: {
  items: ItemSearchEntry[]
  selectedId: number | null
  onSelect: (item: ItemSearchEntry) => void
  resetKey: string
  hasMore: boolean
  loadingMore: boolean
  /** True after a failed page load: stops automatic retries until the user asks again. */
  loadMoreFailed: boolean
  onEndReached: () => void
  /** Text shown when there are no rows; null while a search is still running. */
  emptyMessage: string | null
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)

  // A new search starts at the top.
  useEffect(() => {
    if (containerRef.current) containerRef.current.scrollTop = 0
  }, [resetKey])

  // Asks for the next page when the visible window gets close to the end of what is loaded.
  const nearEnd = scrollTop + VIEWPORT_HEIGHT >= (items.length - END_THRESHOLD_ROWS) * ROW_HEIGHT
  useEffect(() => {
    if (hasMore && !loadingMore && !loadMoreFailed && nearEnd) onEndReached()
  }, [hasMore, loadingMore, loadMoreFailed, nearEnd, items.length, onEndReached])

  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN)
  const last = Math.min(items.length, Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + OVERSCAN)
  const selectedIndex = items.findIndex(i => i.id === selectedId)

  const move = (index: number) => {
    const target = items[Math.min(items.length - 1, Math.max(0, index))]
    const container = containerRef.current
    if (!target || !container) return
    onSelect(target)
    const top = items.indexOf(target) * ROW_HEIGHT
    if (top < container.scrollTop) container.scrollTop = top
    else if (top + ROW_HEIGHT > container.scrollTop + VIEWPORT_HEIGHT) container.scrollTop = top + ROW_HEIGHT - VIEWPORT_HEIGHT
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(selectedIndex + 1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(selectedIndex < 0 ? 0 : selectedIndex - 1) }
  }

  return (
    <div
      ref={containerRef}
      role="listbox"
      tabIndex={0}
      aria-label="Resultados de la búsqueda"
      onKeyDown={onKeyDown}
      onScroll={e => setScrollTop(e.currentTarget.scrollTop)}
      className="overflow-y-auto focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2C6B2F]"
      style={{ height: VIEWPORT_HEIGHT }}
    >
      {items.length === 0 && emptyMessage && (
        <p className="py-16 text-center text-[14px] text-[#646D67]">{emptyMessage}</p>
      )}
      <div style={{ height: items.length * ROW_HEIGHT, position: 'relative' }}>
        {items.slice(first, last).map((item, offset) => {
          const selected = item.id === selectedId
          const highlighted = isRecipeSegment(item.fullCode)
          return (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={selected}
              tabIndex={-1}
              onClick={() => onSelect(item)}
              className={cn(
                'absolute inset-x-0 flex items-center gap-3 border-b border-[#E4E8E2] px-4 text-left text-[14px] text-[#141A15] hover:bg-[#F6F8F6]',
                selected && 'bg-[#E6EFE6] shadow-[inset_2px_0_0_#2C6B2F]',
              )}
              style={{ top: (first + offset) * ROW_HEIGHT, height: ROW_HEIGHT }}
            >
              <span className="w-[104px] shrink-0 font-mono text-[13px] font-bold">{item.fullCode}</span>
              <span className="min-w-0 flex-1 truncate">{item.fullName}</span>
              <span className={cn(
                'shrink-0 rounded-[2px] px-2 py-0.5 text-[11px] font-semibold',
                highlighted ? 'bg-[rgba(44,107,47,0.12)] text-[#24582A]' : 'bg-[#EEF0EB] text-[#4B5550]',
              )}>
                Seg. {segmentOf(item.fullCode)}
              </span>
            </button>
          )
        })}
      </div>
      {loadingMore && <p className="py-3 text-center text-[12px] text-[#646D67]">Cargando más artículos…</p>}
    </div>
  )
}
