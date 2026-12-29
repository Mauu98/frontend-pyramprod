import { apiClient } from '@/lib/api-client'
import type { CompanySettings } from '@/types/api.types'

export const companySettingsService = {
  get: () => apiClient.get<CompanySettings>('/company-settings').then(r => r.data),

  /** ADMIN only. A blank value clears the setting. */
  update: (body: CompanySettings) => apiClient.put<CompanySettings>('/company-settings', body).then(r => r.data),
}
