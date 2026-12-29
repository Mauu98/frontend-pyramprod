import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileMigrationDialog } from '@/components/buscador/FileMigrationDialog'
import { companySettingsService } from '@/services/company-settings.service'
import { useAuthStore } from '@/stores/auth.store'

/**
 * "Migración de archivos" tool of the Buscador. It is available once the company's files folder is
 * configured (and for administrators, who can configure it from the dialog). `codes` is the current filtered list.
 */
export function useFileMigration(codes: string[]): { available: boolean; start: () => void; dialog: ReactNode } {
  const [open, setOpen] = useState(false)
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
    start: () => setOpen(true),
    dialog: (
      <FileMigrationDialog open={open} onClose={() => setOpen(false)} codes={codes} filesRoot={filesRoot} isAdmin={isAdmin} />
    ),
  }
}
