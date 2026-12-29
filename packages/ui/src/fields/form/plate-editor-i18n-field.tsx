import type { LocaleCode, LocaleConfig } from "@simplix-react/i18n";
import type { Value } from "platejs";
import { type CSSProperties, useEffect, useState } from "react";
import type { CommonFieldProps } from "../../crud/shared/types";
import { useUIDefaults } from "../../provider/ui-defaults-context";
import { EMPTY_EDITOR_VALUE } from "../plate-editor/types";
import type { PlateEditorVariant } from "../shared/plate-editor-presets";
import { PlateEditorSlot } from "../shared/plate-editor-slot";
import { isPlateEditorEmpty, parsePlateI18nFromJson } from "../shared/plate-editor-helpers";
import { FieldWrapper } from "../shared/field-wrapper";
import { LanguageInset } from "../shared/language-inset";
import { LanguageFillBar, LanguageSelector, type LanguageSelectorPlacement } from "../shared/language-selector";

export interface PlateEditorI18nFieldProps extends CommonFieldProps {
  value: Record<LocaleCode, string>;
  onChange: (value: Record<LocaleCode, string>) => void;
  languages: LocaleConfig[];
  selectedLanguage?: LocaleCode;
  onLanguageChange?: (language: LocaleCode) => void;
  /**
   * Where the language selector is drawn. Omitted, the installation's choice applies
   * (`UIProvider` `defaults.languageSelectorPlacement`, `"label"` unless set). Under `"inset"` the
   * editor draws the column a multi-line field draws, at the inline end inside its frame.
   */
  languageSelectorPlacement?: LanguageSelectorPlacement;
  variant?: PlateEditorVariant;
  placeholder?: string;
  defaultHeight?: number | string;
  minHeight?: number | string;
  maxHeight?: number | string;
  resizable?: boolean;
}

export function PlateEditorI18nField({
  value,
  onChange,
  languages,
  selectedLanguage,
  onLanguageChange,
  languageSelectorPlacement,
  variant = "standard",
  placeholder,
  defaultHeight,
  minHeight,
  maxHeight,
  resizable,
  label,
  labelKey,
  error,
  warning,
  description,
  required,
  disabled,
  className,
  ...variantProps
}: PlateEditorI18nFieldProps) {
  const [internalLang, setInternalLang] = useState(languages[0]?.code);

  const currentLang = selectedLanguage ?? internalLang;
  const handleLangChange = onLanguageChange ?? setInternalLang;

  useEffect(() => {
    // process is not typed in browser bundles — access via globalThis to avoid @types/node dependency
    const nodeEnv = (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env?.NODE_ENV;
    if (nodeEnv !== "production" && selectedLanguage && !onLanguageChange) {
      console.warn("PlateEditorI18nField: selectedLanguage provided without onLanguageChange — unsupported binding mode");
    }
  }, [selectedLanguage, onLanguageChange]);

  const languageCodes = languages.map((l) => l.code);
  const parsedMap = parsePlateI18nFromJson(value, languageCodes, EMPTY_EDITOR_VALUE);
  const filledLanguages = Object.entries(parsedMap)
    .filter(([, v]) => !isPlateEditorEmpty(v))
    .map(([k]) => k);

  const currentPlateValue: Value = parsedMap[currentLang] ?? EMPTY_EDITOR_VALUE;

  const handleChange = (v: Value) => {
    onChange({ ...value, [currentLang]: JSON.stringify(v) });
  };

  const uiDefaults = useUIDefaults();
  const placement = languageSelectorPlacement ?? uiDefaults.languageSelectorPlacement;

  // The editor holds many lines, so inside its frame it draws what a multi-line field draws: the
  // column of languages. One form then shows one selector for a field of one line and one for a
  // field of many, wherever the installation puts them.
  // Not closed with the field: it changes which language is shown and no value, and a reader who may only
  // read the field reads the other languages by it. The wrapper is not told of `disabled` for the same
  // reason, since its fieldset closes every control inside it; the control that writes is closed by its own.
  const languageSelector = languages.length > 1 ? (
    <LanguageSelector
      languages={languages}
      value={currentLang}
      onChange={handleLangChange}
      filledLanguages={filledLanguages}
      placement={placement}
      control="textarea"
    />
  ) : undefined;
  const insetSelector = placement === "inset" ? languageSelector : undefined;

  return (
    <FieldWrapper
      label={label}
      labelKey={labelKey}
      labelExtra={placement === "label" ? languageSelector : undefined}
      error={error}
      warning={warning}
      description={description}
      required={required}
      className={className}
      {...variantProps}
    >
      {({ labelId, describedBy }) => {
        // `reserve` keeps the toolbar and the text clear of the column: it is a padding of the
        // editor's frame, so the column stands inside the frame's border, beside both.
        const renderEditor = (reserve?: CSSProperties) => (
          <PlateEditorSlot variant={variant} defaultHeight={defaultHeight} style={reserve}>
            {(Preset) => (
              <Preset
                key={currentLang}
                aria-labelledby={labelId}
                aria-describedby={describedBy}
                value={currentPlateValue}
                onChange={handleChange}
                placeholder={placeholder}
                readOnly={disabled}
                disabled={disabled}
                defaultHeight={defaultHeight}
                minHeight={minHeight}
                maxHeight={maxHeight}
                resizable={resizable}
                style={reserve}
              />
            )}
          </PlateEditorSlot>
        );
        return insetSelector ? (
          <LanguageInset
            control="textarea"
            selector={insetSelector}
            bar={<LanguageFillBar languages={languages} value={currentLang} filledLanguages={filledLanguages} />}
          >
            {renderEditor}
          </LanguageInset>
        ) : (
          renderEditor()
        );
      }}
    </FieldWrapper>
  );
}
