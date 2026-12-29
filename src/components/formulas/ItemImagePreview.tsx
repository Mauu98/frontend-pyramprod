import { useEffect, useState } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { apiClient } from '@/lib/api-client'

/** Loads and shows the image of an item (give it key={itemId} to reset), or a placeholder when it has none. */
export function ItemImagePreview({ itemId, alt }: { itemId: number; alt: string }) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [hasImage, setHasImage] = useState<boolean | null>(null)

  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    apiClient.get<Blob>(`/items/${itemId}/image`, { responseType: 'blob' })
      .then(res => {
        if (cancelled) return
        url = URL.createObjectURL(res.data)
        setObjectUrl(url)
        setHasImage(true)
      })
      .catch(() => { if (!cancelled) { setObjectUrl(null); setHasImage(false) } })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
  }, [itemId])

  if (hasImage === null) return <div className="h-44 animate-pulse rounded-lg bg-[#EEF0EB]" />
  if (hasImage && objectUrl) return <img src={objectUrl} alt={alt} className="h-44 w-full rounded-lg object-contain" />
  return (
    <div className="flex h-44 flex-col items-center justify-center gap-2 blueprint-grid rounded-[3px] border border-[#D3D8D0] text-[#4B5550]">
      <ImageIcon size={26} strokeWidth={1.5} aria-hidden="true" />
      <p className="text-[13px]">Sin imagen</p>
    </div>
  )
}
