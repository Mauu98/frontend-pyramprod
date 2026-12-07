import { apiClient } from '@/lib/api-client'
import { fileNameFromDisposition, unwrapBlobError } from '@/lib/file-download'
import type { DesktopInfo, DesktopJob, DesktopJobCreated, DesktopJobRequest } from '@/types/api.types'

export const desktopService = {
  createDesktopJob: (body: DesktopJobRequest) =>
    apiClient.post<DesktopJobCreated>('/desktop-jobs', body).then(r => r.data),

  getDesktopJob: (jobId: number) =>
    apiClient.get<DesktopJob>(`/desktop-jobs/${jobId}`).then(r => r.data),

  getDesktopInfo: () =>
    apiClient.get<DesktopInfo>('/desktop/info').then(r => r.data),

  /** Downloads the latest helper installer; the endpoint needs the JWT, so a plain link cannot be used. */
  downloadInstaller: () =>
    apiClient
      .get<Blob>('/desktop/download', { responseType: 'blob' })
      .then(r => ({ blob: r.data, fileName: fileNameFromDisposition(r.headers['content-disposition']) }))
      .catch(unwrapBlobError),
}
