import { useEffect, useRef, useState } from 'react'
import { serverMessage } from '@simplix-react/api'
import { ActionBar } from "../../../crud/shared/action-bar";
import { FileText, X } from 'lucide-react'
import type { LocaleCode, LocaleConfig } from '@simplix-react/i18n'
import { useTranslation } from '@simplix-react/i18n/react'
import { useFlatUIComponents } from '../../../provider/ui-provider'
import { I18nTextField } from '../../form/i18n-text-field'
import { descriptionLanguageOf } from '../description-language'
import { partAttributes, slotAttributes } from '../../../design/slot-style'
import {
  descriptionEditDialogTitleRowStyle,
  descriptionEditDialogBodyStyle,
  descriptionEditDialogCloseStyle,
} from './description-edit-dialog.style'

export interface DescriptionEditDialogProps {
  open: boolean
  onClose: () => void
  /**
   * Saves the description. The dialog closes once it resolves; when it rejects the dialog stays
   * open with the text typed and says why, in the server's sentence when the error carries one.
   */
  onSave: (i18n: Record<string, string>) => Promise<void>
  /**
   * The description is kept in the field and stored by the form's save (`deleteOnSave`): the button
   * then applies it, and the dialog says when it is stored.
   */
  keptForSave?: boolean
  fileName?: string
  initialValue?: Record<string, string>
  languages: LocaleConfig[]
  initialLang?: LocaleCode
  /**
   * The language the form edits in. With `onLanguageChange` it is a controlled pair, as on
   * `I18nTextField`: the dialog opens on it, reports a switch while it is open, and hands the
   * form's language back when it closes, so what is typed next goes where the form showed it would.
   */
  selectedLanguage?: LocaleCode
  onLanguageChange?: (language: LocaleCode) => void
}

/**
 * i18n description edit dialog.
 *
 * Uses I18nTextField (form/i18n-text-field) for language-aware input.
 * The LanguageSelector is rendered inside I18nTextField's labelExtra slot.
 */
export function DescriptionEditDialog({
  open,
  onClose,
  onSave,
  keptForSave = false,
  fileName,
  initialValue,
  languages,
  initialLang,
  selectedLanguage,
  onLanguageChange,
}: DescriptionEditDialogProps) {
  const { t } = useTranslation('simplix/ui')
  const {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    Button,
  } = useFlatUIComponents()

  const firstLang = descriptionLanguageOf(undefined, languages)
  const [currentLang, setCurrentLang] = useState<LocaleCode>(initialLang ?? firstLang)
  const [working, setWorking] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const shownLang = selectedLanguage ?? currentLang
  // The language the form edited in when a switch was first made here.
  const formLang = useRef<LocaleCode | undefined>(undefined)
  const changeLang = (language: LocaleCode) => {
    formLang.current ??= shownLang
    setCurrentLang(language)
    onLanguageChange?.(language)
  }

  // Reset state when the dialog opens, and only then: a redraw while it is open (the form's edit
  // language changing with the dialog's, a field handing a fresh initialValue) keeps what was typed.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open && !wasOpen.current) {
      setWorking(initialValue ?? {})
      setCurrentLang(initialLang ?? firstLang)
      setFailure(null)
    }
    if (!open && formLang.current !== undefined) {
      onLanguageChange?.(formLang.current)
      formLang.current = undefined
    }
    wasOpen.current = open
  }, [open, initialValue, initialLang, firstLang, onLanguageChange])

  async function handleSave() {
    setSaving(true)
    setFailure(null)
    try {
      await onSave(working)
      onClose()
    } catch (error) {
      setFailure(serverMessage(error) ?? t('file.description.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      {/* Custom close in-header: title + X share one flex row (vertical align) and the title truncates (issue 1). */}
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader className="min-w-0">
          <div className="flex min-w-0 items-center" {...slotAttributes(descriptionEditDialogTitleRowStyle, {})}>
            <FileText size={16} aria-hidden="true" className="shrink-0" />
            <DialogTitle className="min-w-0 flex-1 truncate">
              {fileName ?? t('file.description.title')}
            </DialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              aria-label={t('file.description.close')}
              className="shrink-0"
              {...partAttributes(descriptionEditDialogCloseStyle, {})}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>
          <DialogDescription className={keptForSave ? undefined : 'sr-only'}>
            {t(keptForSave ? 'file.description.keptForSave' : 'file.description.placeholder')}
          </DialogDescription>
        </DialogHeader>

        {/* py only - no horizontal padding so the i18n input is flush with header/footer (issue 2) */}
        <div {...slotAttributes(descriptionEditDialogBodyStyle, {})}>
          <I18nTextField
            value={working as Record<LocaleCode, string>}
            onChange={(v) => setWorking(v)}
            languages={languages}
            selectedLanguage={shownLang}
            onLanguageChange={changeLang}
            label={t('file.description.label')}
            placeholder={t('file.description.placeholder')}
            maxLength={100}
            error={failure ?? undefined}
          />
        </div>

        <DialogFooter>
          <ActionBar
            confirm={{ label: t(keptForSave ? 'file.description.apply' : 'file.description.save'), onClick: () => void handleSave(), loading: saving }}
            exit={{ label: t('file.description.cancel'), onClick: onClose }}
          />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
