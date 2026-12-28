import { useCallback } from 'react'
import { addToast } from '@simplix-react/headless'
import { useTranslation } from '@simplix-react/i18n/react'
import { downloadAttachment } from './download-attachment'
import type { FileAttachmentItem, FileFieldApi } from './types'

/**
 * Saves the file of an attachment row under its own name, and tells the reader in a toast when it
 * could not be saved: the row looks the same before and after a download, so a failure left
 * unsaid reads as a button that does nothing.
 */
export function useAttachmentDownload({
  fetchBlobUrl,
  fetchDownloadUrl,
}: Pick<FileFieldApi, 'fetchBlobUrl' | 'fetchDownloadUrl'>): (item: FileAttachmentItem) => void {
  const { t } = useTranslation('simplix/ui')
  return useCallback(
    (item) => {
      void downloadAttachment({
        attachmentId: item.attachment?.attachmentId,
        fileName: item.attachment?.originalName ?? item.file?.name,
        fileSize: item.attachment?.fileSize,
        url: item.attachment?.url,
        fetchBlobUrl,
        fetchDownloadUrl,
      }).then((saved) => {
        if (!saved) addToast({ type: 'error', message: t('file.downloadFailed') })
      })
    },
    [fetchBlobUrl, fetchDownloadUrl, t],
  )
}
