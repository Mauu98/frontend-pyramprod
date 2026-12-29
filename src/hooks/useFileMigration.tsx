import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useToast } from '@/components/ui/use-toast'
import { translateApiError } from '@/lib/api-error'
import { FileMigrationDialog } from '@/components/buscador/FileMigrationDialog'
import { companySettingsService } from '@/services/company-settings.service'
import { useAuthStore } from '@/stores/auth.store'

/**
 * "Migración de archivos" tool of the Buscador. It is available once the company's files folder is
 * configured (and for administrators, who can configure it from the dialog). `loadCodes` fetches the codes of the
 * current filter from the server; it runs once when the tool starts, never while typing.
 */
export function useFileMigration(
  loadCodes: () => Promise<string[]>,
): { available: boolean; starting: boolean; start: () => void; dialog: ReactNode } {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [starting, setStarting] = useState(false)
  const [codes, setCodes] = useState<string[]>([])
  const isAdmin = useAuthStore(state => state.role === 'ADMIN')
  const { data: settings } = useQuery({
    queryKey: ['company-settings'],
    queryFn: companySettingsService.get,
    refetchOnMount: 'always',
    staleTime: 0,
  })
  const filesRoot = settings?.filesRoot ?? null
  const available = settings !== undefined && (filesRoot !== null || isAdmin)
  return {
    available,
    starting,
    start: () => {
      setStarting(true)
      loadCodes()
        .then(loaded => { setCodes(loaded); setOpen(true) })
        .catch(err => toast(translateApiError(err), { variant: 'error' }))
        .finally(() => setStarting(false))
    },
    dialog: (
      <FileMigrationDialog open={open} onClose={() => setOpen(false)} codes={codes} filesRoot={filesRoot} isAdmin={isAdmin} />
    ),
  }
}
