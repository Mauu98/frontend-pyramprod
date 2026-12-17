import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { inputBase } from '@/components/ui/form-tokens'
import type { ItemSearchResult } from '@/lib/formulas'

const MIN_QUERY_LENGTH = 2
const DEBOUNCE_MS = 300
const MAX_VISIBLE_RESULTS = 8

/** Item search box with a results dropdown; an optional predicate narrows the results client-side. */
export function ItemSearchInput({ selected, onSelect, placeholder, ariaLabel, filter }: {
  selected: ItemSearchResult | null
  onSelect: (item: ItemSearchResult | null) => void
  placeholder: string
  ariaLabel: string
  filter?: (item: ItemSearchResult) => boolean
}) {
  const [text, setText] = useState('')
  const [results, setResults] = useState<ItemSearchResult[]>([])
  const [showDrop, setShowDrop] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  // Each search gets a number; a response that arrives after a newer search started is dropped.
  const requestRef = useRef(0)
  const [failed, setFailed] = useState(false)

  useEffect(() => () => clearTimeout(debounceRef.current), [])

  const handleChange = (value: string) => {
    setText(value)
    onSelect(null)
    clearTimeout(debounceRef.current)
    if (value.length < MIN_QUERY_LENGTH) { setResults([]); setShowDrop(false); return }
    const request = ++requestRef.current
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await apiClient.get<ItemSearchResult[]>(`/items/search?q=${encodeURIComponent(value)}`)
        if (request !== requestRef.current) return
        setResults(filter ? res.data.filter(filter) : res.data)
        setFailed(false)
      } catch {
        if (request !== requestRef.current) return
        setResults([])
        setFailed(true)
      }
      setShowDrop(true)
    }, DEBOUNCE_MS)
  }

  return (
    <div className="relative">
      <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#98A2B3]" />
      <input
        aria-label={ariaLabel}
        value={selected ? `${selected.fullCode} — ${selected.fullName}` : text}
        onChange={e => handleChange(e.target.value)}
        onFocus={() => {
          if (selected) { onSelect(null); setText('') }
          if (results.length) setShowDrop(true)
        }}
        className={cn(inputBase, 'pl-9')}
        placeholder={placeholder}
      />
      {showDrop && (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-xl border border-[#E4E7EC] bg-white shadow-xl">
          {results.length === 0 ? (
            <p className="px-4 py-2.5 text-[13px] text-[#98A2B3]">{failed ? 'No se pudo buscar. Probá de nuevo.' : 'Sin resultados'}</p>
          ) : results.slice(0, MAX_VISIBLE_RESULTS).map(r => (
            <button
              key={r.id}
              type="button"
              onClick={() => { onSelect(r); setShowDrop(false) }}
              className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-[#F9FAFB]"
            >
              <span className="shrink-0 font-mono text-[12px] text-[#667085]">{r.fullCode}</span>
              <span className="text-[14px] text-[#101828]">{r.fullName}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
