# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com),
and this project adheres to [Semantic Versioning](https://semver.org).

The topmost section is always the next version, marked `Unreleased`. The release
workflow stamps it with the released version and date, then opens a fresh
`Unreleased` section for the following development version.

## [0.3.24] - Unreleased

### Fixed

- **ui**: the language selector of `I18nTextField`, `I18nTextareaField` and `PlateEditorI18nField` stays open while the field is disabled. It changes which language is shown and no value, and closed with the field it left a reader who may only read a form with one language of it. A caller's own `prefixControl` or `suffixControl` of `I18nTextField` is still closed with the field.
- **ui**: the summary of a one-day period in the date range picker reads `1 day` in English, where it read `1 days`. The unit words `unit.days` and `unit.persons` have a singular too, for a caller that hands their `count`.
- **ui**: a file whose upload met no response says that the connection failed and names the button that sends it again (`file.uploadUnreached`), where the row said "Upload failed" as for a file the server refused. A refusal keeps the server's own sentence, or "Upload failed" where it gave none.
- **ui**: `BulkActionBar` says how many rows are selected in one sentence of its own (`list.selected`), where it set the number and the caller's words side by side and read `1selected` in English. `selectedLabel` words the sentence for a caller that names what is selected; `countLabel` is deprecated and drawn no longer.
- **ui**: a `Dialog` with nothing between its header and its footer (a refusal, a confirmation) is as tall as its words on a phone-width window. Stretched to the screen as a dialog with a body is, it stood as a blank page under its buttons.
- **ui**, **headless**: a record just deleted is not read again. `adaptOrvalDelete` hands `onSettled` the key of the record that is gone (`DeletedRecord`), and the callback of `useInvalidateEntity` marks that record's reads, at its own address or with its key as a parameter, as stale without refetching them: the record still stood on screen at that moment, and each of its reads ended in a "not found" nobody had caused.

## [0.3.23] - 2026-12-29

### Added

- **ui**: `useOpenDialogCount` says how many dialogs stand open, and `ConfirmDialog` is one of them (it holds the record's place, as `useHoldRecordPlace` does). A form whose save asks the reader something first can tell that it waits on an answer and not on the server.

### Fixed

- `DatePicker` with a time no longer replaces a time outside `minDate` and `maxDate` when Select is pressed: Select waits, and a line under the time says the bound. A picked day whose bound the time does not meet takes its nearest time at once, where the reader sees it.
- `Dialog` and `Sheet` open at their top where the first control that takes the focus is a group of choices below the fold: the group handed the focus to the choice that is set and scrolled to it, past everything said ahead of it. The overlay itself holds the focus then. An overlay that closes in the press that opens the next one no longer takes the focus back into the next one.
- The reason of an action that cannot be taken, under its name in the menu of an `ActionBar` or a row, is drawn at its own ink; it was faded with the entry. A long one breaks into lines.
- **ui**: `ComboboxField` and `MultiSelectField` say that there is nothing to choose where their list is empty and nothing was typed, in place of "No results found", which read as a search that failed.

## [0.3.22] - 2026-12-28

### Added

- `CodeInput` takes `characters` (default `"digits"`). With `"alphanumeric"` a code holds A to Z and 0 to 9, lower case turned into upper case, and can be typed while an input method such as Korean is on: the letter is read from the key pressed, and what the composition writes into a cell is dropped. Such a code offers no `one-time-code` autofill, and its cells are named by the new key `codeInput.character`. `codeType` and `codePaste` take the same option as their last argument (`CodeCharacters`).
- **ui**: a PDF or a video picked in a `FileField` is previewed before the form is saved, from the reader's own copy and with nothing read from the server, also while it is being sent and where it could not be. The row offers it in the place of the download, which gave the reader back the file they had just picked; a stored file keeps its download. A type or a codec the browser cannot show says so (`file.viewer.notShown`). A page whose Content-Security-Policy names no `media-src` has to allow `blob:` there for a video, and in `frame-src` for a PDF.
- **ui**: `MediaEmbed` takes `onError`, for a video that cannot be played, and a `height` in any CSS length. Its `title` names the video for a screen reader too.
- **ui**: `useFileAttachment` answers `heldRemovals`, `canRestore` and `restoreItem` for a stored file taken out under `deleteOnSave`, and `replaceFile`, which sends another file in the place of one row; a `FileAttachmentItem` carries `refused` when the server refused the file itself (400, 413, 415, 422), where sending it again changes nothing.
- An option of `FormFields.RadioGroupField` takes `disabled`: it is drawn and cannot be chosen, where the field was closed whole or the option left out.
- `foldsInto` of `CrudList.Column` may be a function of the row, `undefined` for one that has nothing to state.
- `CrudList.Column` takes `foldsInto`, the key of the column whose cell states this one's value under its own, with its header, while `minTableWidth` leaves it no room.
- `CrudList.Column` takes `leadsBelow`, the table width under which the column is drawn ahead of the others: the name of a row stays in sight where a list that leads with a state or a time is narrowed by an open record. The columns menu keeps the declared order.
- `ListPlaceProvider` opens the list of a page at the search, the order and the page it was left at, where the reader goes back to it; the filters were in the address already. `createTanstackListPlaces(router.history)` is its store for TanStack Router: it keeps a place by the entry of the history and in memory alone, and an application with another router hands in its own `ListPlaceStore`. A list takes part when it keeps its filters in the address (`addressedFilters`), so a list inside a record does not. Without a store nothing changes.
- `useCrudList` answers `isReadingAnew` while the rows it keeps are the answer to the question before (a search, a filter, a sort or a page was changed and the request has not been answered), and `isCountingAnew` while the total is too. `CrudList.Table` takes `busy` for it: the rows stay and stay pressable, one step back and marked `aria-busy`, and a list that kept none draws its first read again. A pressed chip stood over rows it had not narrowed, and nothing said so. `adaptOrvalList` hands on React Query's `isPlaceholderData`, which `OrvalListHookLike` and `ListHookResult` take; a list hook that says nothing of it is drawn as before.
- `readCallingCode(text, library)` and `nationalDigits(text, callingCode)` (`@simplix-react/headless`, and `@simplix-react/ui`): the one reading of a phone number that was typed or pasted with its calling code, for a phone field of an application's own on the web or on a device. `usePhoneNumber` is built on them.
- `usePhoneNumber` takes `countries`, the countries a number can be written under. A number of another country is kept as it was written, with its calling code, for the form to refuse.
- `createSessionAccount` (`@simplix-react/auth`) keeps one account to one page where the tabs of an application share their tokens, and `createBootAuth` builds on it where `accountIdOf` reads the account's id out of the current user: the id is stored beside the tokens, and a tab that finds another account's tokens sends nothing more (`AuthError` of code `ACCOUNT_CHANGED`) and calls `onAccountChanged`, which reloads the page unless the application does otherwise. A tab took every changed token for a refresh, so it went on showing the first person's screens and sent each press in the second one's name. `settleAccount` names the account of a session stored without one, `TokenPair` takes `accountId`, and `createCrossTabSync` takes `onWake`, for a tab the browser froze.
- `pendingForced(forced)` marks the forced parameters of `adaptForcedList` whose missing value is still being read. The list then loads, its total included, where it said that there were no rows before anything had been asked for. A value that is missing for good stays unmarked, and its list empty and settled, as before.
- `CrudList` and `CrudTree` take `rowName`, what a row is called where it is spoken of: on the buttons it draws as a glyph and, in a list, on the handle that moves it and in the sentences of its move. Left out, the columns that name the row (`hideable: false`) answer in a list and the first column in a tree.
- `FieldWrapper` hands the control it wraps `describedBy` beside `id` and `labelId`: the ids of what the field says under the control, for its `aria-describedby`. `DatePicker`, `DateRangePicker`, `TimePicker` and the rich-text editors take `aria-describedby`.
- `CrudList` takes `listKey`, what names the list among the lists of the application, and `ColumnChoiceProvider` the store the columns a reader switched on or off are kept in: the list opens with them on the next visit. `browserColumnChoices(prefix)` is a store in this browser, and an application can hand in its own (`ColumnChoiceStore`). What is kept is the reader's changes, so a column added to the list later is drawn as its screen meant it. Without a name or a store they last as long as the list is on screen, as before.
- `CrudList.Column` takes `hideable`: `false` keeps the reader from switching the column off, for the one that names the row.
- `createFetch` takes `answerWithin`, how many milliseconds a request waits for its answer, asked once for each request: for the head first and then for each further part of the body, so a slow answer that keeps arriving is never ended. A request nobody answers was held as long as the browser does, a minute in Safari and several in Chrome. A request that sends a file has no limit. `createBootHttpFetch`, and `fetchOptions` and `rawFetchOptions` of `createBootAuth`, pass it on.
- `listSeparator(locale)` (`@simplix-react/i18n`), what stands between the members of a list written in one line: "、" in Japanese and Chinese, a comma and a space elsewhere. The filter bar's badges and the facet's button, the reasons under a calendar and `DetailListField` in its comma mode use it; they wrote ", " in every language.
- An option of `ComboboxField` takes a `description`, drawn under its label in the open list, and `createEntitySearch` takes `getDescription`: records whose names alone do not tell them apart are chosen by what they are for.
- `CrudList.Table` takes `onRetry`, drawn as a button under the sentence of a list whose read failed, and `useCrudList` answers `retry` for it, the `refetch` of the list's query. The sentence asked to try again later and the only way was to reload the page.
- `NoAnswerError` (`@simplix-react/contract`), what `createFetch` rejects with where no answer came: the `TypeError` the browser gives for a lost connection, with the request's `path` and `method` and whether it ran out of its own time (`timedOut`). `unansweredRequest(error)` (`@simplix-react/api`) reads it, so a screen can tell a read that is simply asked again from a `POST` that may have been carried out.
- `preloadPlateViewer()` (`@simplix-react/ui/plate-viewer`) loads the renderer of `PlateViewer` ahead of the first document, for a screen that knows one is about to be opened. It never rejects.
- `FormFields.FileField` takes `onFailedCountChange`, told how many files stand in the field that could not be uploaded (`failedCount` of `useFileAttachment`): such a file is in the row and not in the value, so a form that is told nothing saves without it. A file being sent again is not counted.
- `createLazyData(source)`: a module or a catalogue loaded by the first component that reads it and shared by every later one. A load that failed is not kept: it is asked for again while a component reads it.
- `DatePicker` takes `open` and `onOpenChange`, for a caller that closes the calendar itself: a phone's back closed the screen under it.
- The arrow keys move the focus between the days of `Calendar`, by a day or a week and into the month the day stands in, and choose nothing: a keyboard reached a day by a Tab for each day before it. They stop at `minDate` and `maxDate`. Home and End go to the ends of the week's row, PageUp and PageDown to the month before and after.
- `focusCalendarDay`, for the `onOpenAutoFocus` of an overlay of an app's own that opens for a `Calendar`: the focus starts on the calendar's day.
- `TreeSelectField` and `TreeMultiSelectField` take `unread` and `onRetry`, as `ComboboxField` does: nodes that could not be read are told so in the open list with the way to read again, where the list said that nothing was found, and an account that may not read them finds the field closed with the reason under it. A stored value whose node is not there is told as loading or unread, not as its id.
- `useZoneToday` takes `now`, which reads the present moment in epoch milliseconds, for an application that knows its server's time: a device whose clock is wrong started the day on its own. The day and the turn at midnight are judged by it, and a clock learned after the first draw corrects the day on the next render.
- `ActionBar` takes `confirmAlso`, a second way to commit drawn plain directly before `confirm`. In a standard group wider than the bar it goes into the 「⋯」 menu, and `exit` follows it where the two left are still too wide. A verb of the menu that moves the focus keeps it: the menu no longer takes it back to its button.
- `namedBlobOf(response)` answers the bytes of a response as a `File` under the name its `Content-Disposition` gives, for an attachment transport's `fetchBlob`, and `savedFileName(blob, known)` is the name a file is saved under: the known one, the one of the bytes, or one of its kind and type (`image.jpg`), the same in every language.
- `useRecordOnPhone(openForm)` and `openFormOf(view, id)`: whether a record is drawn as the page because the window is a phone's, held while a form is open. `ListDetail` and the console kit's `CrudPage` read this one rule.
- `Button` takes `disabledReason`: a disabled button with a reason is `aria-disabled` in place of `disabled`, takes the focus, does nothing when pressed, and shows the reason in a tooltip on a hover, on the focus and on a press.
- `getErrorKey(error)` and `isServerBreakdown(error)` (`@simplix-react/api`): the key a server names its refusal by (`errorDetail.key`), and whether a failure is a server that broke, which is a 5xx that names no key and no field.
- `Calendar`, `DatePicker`, `DateRangePicker` and `FormFields.DateField`, `DateTimeField` and `DateRangeField` take `dayState(date)`, which closes a day (`{ disabled: true, reason }`) or marks one (`{ reason }`). A closed day takes no press and starts or ends no range, but it keeps the keyboard focus, so its reason is read; each reason stands once under the month with the days it speaks of, since a touch screen shows no tooltip. A stored day that was closed since stays chosen. The picker answers no question of the server's: the date that is sent is judged there.
- `createEntitySearch` and `createEntityFacet` answer `unread` (`"denied"` for an account that may not read the list, `"failed"` for a read that failed) and `retry`. `FormFields.ComboboxField` (`unread`, `onRetry`) and a faceted filter of `FilterBar` (`unread`, `onRetry`) say so to the reader, where both were drawn as 「No results」 and told them the record did not exist. `optionsUnread` and `OptionsUnread` are exported for a picker of an app's own. The reads carry `LIST_READ_META`, so the global error dialog leaves them alone.
- `asciiDigits(text)` writes full-width digits (１２３) as the digits they stand for.
- `browserStorage(kind)`, `pageStorage(kind)` and `storageRefused(kind)` (`@simplix-react/headless`, `@simplix-react/headless/storage` without React, and `@simplix-react/ui`; `storageRefused` from `@simplix-react/auth` too) hand out the browser's `localStorage` or `sessionStorage` without a throw. `browserStorage` answers undefined where the browser refuses it, for a preference. `pageStorage` holds in memory what the browser refuses to keep, until the page is reloaded, for a sign-in. `storageRefused` says whether the browser refuses, so an app can tell its reader.
- `@simplix-react/mock/stop-mocking`: `stopMocking` alone, without MSW, which the entry point of an app that does not mock has no use for. The generated `main.tsx` imports it from there.

### Changed

- **ui**: `ConfirmDialog` draws a confirmation that destroys nothing beside its cancel at the end, as a form draws its save. It led the footer from the other end, so of two windows of one screen one had its answers together and one had them apart.
- **ui**: a stored file taken out of a `FileField` or an `ImageField` under `deleteOnSave` leaves the form without a question, and a line in its place says that it is deleted when the form is saved, with 「되돌리기」 ("Undo", 「元に戻す」). The question said that a deletion cannot be undone, of a file that was still stored. A file deleted at once is asked about as before.
- **ui**: a file that could not be uploaded is taken off a `FileField` or an `ImageField` without a question, since nothing is stored, and one the server refused offers 「다른 파일 선택」 ("Choose another file", 「別のファイルを選択」) in the place of the retry.
- **ui**: `FileDropzone` and the drop zone of the image stage write the types they take in the zone, where only a tooltip told them. The locale keys `file.dropzone.extensions`, `file.dropzone.extensionsTitle`, `file.stage.extensions` and `file.stage.extensionsTitle` are removed, and so are the slots `file-dropzone-extensions`, `file-dropzone-extensions-title`, `stage-dropzone-extensions` and `stage-dropzone-tooltip` with its title and arrow.
- **ui**: `DescriptionEditDialog` takes `keptForSave`, which a field under `deleteOnSave` hands it: its button reads 「적용」 ("Apply", 「適用」) and a line says that the description is stored with the form, where 「저장」 read as stored already.
- `FormFields.CountryField`, `CurrencyField` and `TimezoneField` keep the value when the chosen row is pressed again, as `ComboboxField` and `SelectField` do. The press emptied the field, and a reader who only meant to confirm the value saved the form without it; the clear button is what empties it.
- The columns menu of `FilterBar` stays open while columns are pressed, where it closed on every press, and its last entry brings the list's first look back once something was changed. A column the width had dropped goes back to the width when it is switched on and off again; it was hidden at every width. Switched on, it is drawn in a list as wide as that one and no longer in a much narrower one, such as the same list beside an open record, where the asked columns took all the room.
- The way to another month of `Calendar` and `DatePicker` stops at the month of `minDate` and of `maxDate`, and the way to another year in `month` mode at their years: the button is `aria-disabled` and keeps the focus. The year and month boxes over a `DatePicker` offer no year or month without a day to press, and a year that cuts the month on screen opens on the nearest one. They led on through months whose every day was dim.
- One day of `Calendar` stands in the Tab order: the day the focus was on, else the chosen one, today, or the first that can be pressed. Every day was a stop of its own, thirty presses of Tab from the first to the button under them. `DatePicker`, `DateRangePicker`, the fields built on them and the date filters open with the focus on that day, where they opened on the button of the month before. A test that reaches a day by Tab counts one stop.
- `createAuthFetch` ends no session because its token refresh met no answer: `onRefreshFailure` is not called and the request is rejected with a `TypeError`, a lost connection, so the next request asks for the refresh again. A phone that lost its network for a moment was signed out.
- `PlateViewer` draws a busy placeholder (`role="status"`, `aria-busy="true"`) until its renderer has been fetched, where it drew nothing. A renderer that could not be fetched is asked for again while the viewer stands, and the words of the value are drawn without their formatting meanwhile; the failure was thrown and took the whole screen down.
- `useCrudNavigation` leaves a new form (`mode=new`), for the record it made or for the list, in place of its history entry (`{ replace: true }`): Back from a record that was just created opens the list the reader came from, where it opened the form again, empty.
- The reason a node of `TreeSelectField` or `TreeMultiSelectField` cannot be picked (`getDisabledReason`) stands in small text beside its name (slot `field-tree-reason`), where it was a tooltip no touch screen shows; the row is no longer dimmed as a whole, so the words stay legible. The cap and an empty folder keep their tooltip.
- The reason of a disabled action (`ActionBar`, `CrudDetail.DefaultActions`, `RowActionCell`, `SearchPopover`) is shown by the button itself (`Button`'s `disabledReason`), where a `title` told it to a mouse alone. Such a button is `aria-disabled` and not `disabled`: a style or a test that selects `:disabled` also has to select `[aria-disabled="true"]`.
- `serverMessage` answers nothing for a server that broke (`isServerBreakdown`): its sentence is one generic line for every breakdown and tells the reader neither what became of their work nor what to do. The caller's own words stand.
- A day or a month chosen in `Calendar` carries `aria-pressed`: it was told by its colour alone, which neither a screen reader nor forced colors has.
- The description dialog of `FileField` and `ImageField` hands the form's language back when it closes, where the form went on editing the language the dialog was left on.
- The dialog that confirms the removal of a file names the file in a sentence of its own (`file.remove.messageNamed`), and a file refused for its type is told which types the field takes (`file.validation.taken`).
- The screens `simplix-react scaffold` lays down open the record a create answered with, as a saved edit already opens its record, where they returned to the list and left the reader to find the new row (`crud-page.hbs`, `tree-crud-page.hbs`). The page reads the id with the new `createdRecordId(created, idField)` of `@simplix-react/ui`, which also reads a record under `data` or `body` of an answer the hook did not open, and returns to the list when the create named no record. The generated form's `onSuccess` is typed `(saved?: unknown) => void`.
- `QueryFallback` takes `isError` and `onRetry`: a read that failed says 「Could not load」 with 「Try again」 (`common.loadFailedTitle`, `common.loadFailedDescription`, `common.retry`, in English, Korean and Japanese) and is no longer told as a record that does not exist, and no not-found dialog opens for it. The generated `detail.hbs` and `form.hbs` pass the read's `isError` and `refetch`.
- `TreeSelectField` and `TreeMultiSelectField` read 「Select...」 (`field.selectOption`) while closed with nothing picked, the prompt a closed combobox shows, where they read the search box's 「Search...」 (`tree.searchPlaceholder`) and so told the reader to search a field that is pressed to pick. The search box of the open tree keeps 「Search...」, and a `placeholder` the field is given still wins.
- `FormFields.ComboboxField` takes `picked`, the values a field that collects several has picked. The list then stays open after a pick with the typed search kept, marks the picked rows (`aria-selected`, with `aria-multiselectable` on the list), keeps the focus in the search box, and reports a picked row again through `onChange` when it is pressed again, so the caller takes the value back. Escape, a press outside and the field's toggle close it. Without `picked` the field holds one value and closes on a pick, as before. The list's cursor returns to the first row when the visible options change by value, where a caller's new array of the same options sent it back after every render.
- `PlateEditorI18nField` draws its language selector where the installation puts it (`UIProvider` `defaults.languageSelectorPlacement`, or the field's new `languageSelectorPlacement`), where it drew the stepper in the label row whatever the installation had set. Under `"inset"` the editor draws the column of languages at the inline end inside its frame, with the fill bar along its bottom edge, as `I18nTextareaField` does, so a form that sets `inset` no longer shows a third kind of selector. The editor presets (`PlateEditorBasic`, `PlateEditorStandard`, `PlateEditorAdvanced`) take `style`, the inline style of the frame that holds the toolbar and the content.
- The editor's toolbar names a shortcut as the reader's keyboard labels it: 「Ctrl+B」 and 「Ctrl+Alt+8」 on Windows and Linux, 「Cmd+B」 and 「Cmd+Option+8」 on a Mac, where it said 「Cmd」 everywhere. `keyHint` and `isApplePlatform` are exported for any other hint.
- Korean: `field.switchToLanguage` reads 「{{language}} 입력으로 전환」 and `list.deleteDescription` reads 「이 {{entity}} 1건을 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.」, where each wrote both forms of a particle in brackets after the value (「(으)로」, 「을(를)」). A test of the catalogs refuses that form.
- A file's row in `FileField` and `ImageField` shows its description in the reader's language (the locale of the screen), where it showed the language the form edits in: the description dialog moves that language, so a row on a Korean screen showed the Japanese text after the Japanese one was written last. When the reader's language holds no description the row shows the one of the edit language (`selectedLanguage`), so a text just typed in that language alone is still seen, and otherwise the first of `languages` that holds one. `shownDescription(descriptionI18n, readerLanguage, editLanguage, languages?)` is the rule, exported for a part that states a stored file outside a field; `FileSection` takes `languages`.
- A file's row states the share and what was sent of the file's size while the file is uploaded (「업로드 중 · 42% · 3.4 / 8 MB」, `file.status.uploadingProgress`; `file.status.uploadingPercent` for a file whose size is not known; both new in the `ui` locales), from the progress its bar already holds, where it said 「업로드 중」 alone for as long as the upload took. A transport that reports no progress until the upload is complete leaves the old words and the moving bar. `FileListItem` takes `sizeBytes`, and `uploadCaption(progress, sizeBytes)` gives the key and its values. The numbers are not announced at every step: the caption is a live region only while it carries none, and the bar holds `aria-valuenow`.
- `FormFields.NumberField` keeps a typed value outside `min` and `max` and states the limit as the field's error, where it changed the value without a word (501 became 500 on the keystroke, 0 became 1 when focus left), so a reader believed the typed value was saved. The value reaches `onChange` as typed, the field says 「Enter a value from 1 to 500」 (`field.numberOutOfRange`, or `field.numberBelowMin` and `field.numberAboveMax` for a field with one bound; en, ko, ja) until the value is inside the bounds, an `error` the caller gives is shown in its place and a disabled field says nothing. The spinner buttons still stop at the bounds. `outOfRange="clamp"` brings the old behaviour back. `NumberInput` takes the same option and still clamps by default, since the bare control has nowhere to state a limit; `numberRangeError` is the judgement, exported with the field.
- `TreeSelectField` and `TreeMultiSelectField` open with the root expanded when the tree has exactly one root with nodes under it, since nothing under it can be picked until it is opened. The reader can close it, and a tree of several roots stands closed as before.
- **Change of behaviour:** a day alone is chosen by its press. `DatePicker` without `showTime`, and with it `FormFields.DateField`, `DateNavigator` and the from and to of `TimeRangeSelector`, hands the day to `onChange` and closes, where 「Select」 had to be pressed as well; its footer keeps 「Close」 alone. The day already chosen closes the calendar and calls nothing, and with nothing chosen today is told by `aria-current` and no longer drawn as chosen. A day with a time and `DateRangePicker` still wait for 「Select」. A test or a script that presses 「Select」 in a day field presses the day alone.
- The hour and minute boxes of `TimePicker`, and of the time of `DatePicker`, open their list on a press, an arrow key, `Alt+ArrowDown` (which leaves the time as it is) or typing, and no longer on the focus alone. A form that sends the reader to a refused time focuses its box, and the list that opened there covered the sentence under the field that says why; going through a form with Tab dropped a list at every box. `MultiSelectField` opens by the same rule: a press, an arrow key, Enter or typing. A test that opens either list with a focus event has to press the box.

### Fixed

- **ui**: `TreeSelectField` keeps the branches a reader opened while its form is drawn again with a new array of the same tree. An option of `MultiSelectField` takes `description`, what choosing it means, stated under its label in the open list.
- `FileField` tells its form how many stored files taken out of it can still be put back (`onHeldRemovalsChange`), so a form can keep the field mounted over a hidden tab.
- `ActionBar`: a sentence handed as `leading` that leaves the first action no room, or is wider than the bar, takes a line of its own over the actions and wraps there. On a phone the reason a form is held was cut at the edge of the screen, and the one action that lifts it stood outside.
- A press on a toast no longer closes the dialog or the sheet it is drawn over. The toast stands outside their content, so putting it away was read as a press beside the dialog, and what was typed there went with it.
- **ui**: a file or image field that takes one file says "One file" in English, where it said "Up to 1 files".
- **ui**: the value a narrow `CrudList` states under another (`foldsInto`) takes the next line whole where its label leaves it no room, and is broken only where the cell is narrower than the value. It stood on one line with its label and was cut in the middle of a time.
- **ui**: the bars of `TimeRangeSelector` follow a box that comes back to the width the chart was created with, a menu folded and opened again: they kept the wide drawing and stood over other hours than their own.
- **ui**: `useChartTheme`, and with it every chart and the time strip, reads the colours again when the document takes its design or another colour theme. A chart drawn before the design's stylesheets had loaded kept the colours of no design until the screen was left.
- **calendar**: the weekday row of the month view scrolls with the days under a sticky top, so the two keep one set of columns beside a scrollbar.
- **calendar**: the header's range and an item's times are joined by `joinRange` in Korean, Japanese and English.
- **ui**: the strip that fades the columns into the sticky row buttons of `CrudList` takes the row's own colour, where a pale band stood before the buttons of an open row.
- **ui**: `DateRangePicker` with `numberOfMonths={1}` states both days of its range in its field, where it showed the first day alone.
- **ui**: the line between two rows of `CrudList` runs on under the row's buttons, where their sticky cell covered it.
- **ui**: the arrows of the hour in `TimePicker`, `TimeSelectControl` and the date picker's time go over noon and midnight by the clock: an hour before 12:15 PM is 11:15 AM, where the half of the day stayed and it became 11:15 PM.
- **headless, ui**: a range is joined by the mark of the reader's language (`~` in Korean, a wave dash in Japanese, an en dash in any other) through the new `joinRange`; the date filters, the range picker and the time range selector wrote an en dash in every language and three dots for an open end.
- The lead of an `ActionBar` that draws nothing keeps no distance before the first button.
- `toastHoldProps(id)` of `@simplix-react/headless` and `@simplix-react/ui`: a toast stays while the pointer or the focus is on it, and one with an action at least 10 seconds.
- The placeholder of an empty rich text editor is drawn in the muted ink at its full strength, as every other field's is. The editor library writes a third of the opacity on it inline, which read at 2.1:1 on white.
- A press beside the small button that clears a date, a date range or a picked value reaches it. The button is drawn at 18 to 20 pixels, and a thumb that landed four pixels beside it opened the field's calendar instead. The press reaches four pixels past the drawn button on every side; nothing is drawn larger.
- A list-detail panel reads the width its design names again when the window's width changes. It was read once, when the panel was drawn, so a window made narrower kept the wide panel and left the list beside it too little room. A width the reader dragged stays. What a folded column states under the name of its row stands centred on its line: a badge there was stretched to the height of the line.
- The first action of an `ActionBar` keeps its place where its label is wider than the line: the label is cut at its end and stands whole in the button's title, and only the actions after it go into the menu. `layoutActionBar` answers the key of the cut action as `cut`.
- A column a list has room for comes back once the record beside the list has closed, also where the width of the list is no whole number: the width a table needs was remembered up to half a pixel over the one the observer reports.
- The head of a column a list or a tree can be sorted by carries `aria-sort` (`ascending`, `descending`, `none`): the arrow alone told the order, and no screen reader reads it. A list also keeps a column it has room for within a pixel: the width a table needs was remembered whole and compared without the pixel the first reading allows, so a column left when a record opened beside the list and did not come back when it closed.
- `useCrudList` turns to the last page there is where the page it asked for holds no row any more, though the total says there are some: the only row of the last page was deleted, or the reader came back to a page whose rows were gone. It said that there was nothing.
- The selection of `useCrudList` named other records once a page was turned, a column sorted or a filter pressed, and after the same list was read again with a new record in it: it was a set of positions, so an action on the selected rows (a delete among them) ran on rows nobody had selected. It takes `rowId` and is then kept by the record: a row that moved stays selected and one that is drawn no longer is let go. Without `rowId` it is let go whenever the page, its size, the sort, the search or a filter changes. `useRowSelection(rows, rowId)` is the same selection for a list that draws its rows itself.
- `ActionBar` keeps the node of its `leading` apart from the button after it and on its line, and gives that button its own corners: a count of changes ran into the undo button beside it.
- **ui**: Clearing a combobox, a tree select, a country, a currency or a time zone field moves the focus to the field. The clear button is removed with the value it clears, and a keyboard or a screen reader was left at the top of the page.
- `MultiSelectField` drops the text typed to find an option once the option is chosen, and when the list closes or the field is left. The text stayed in the box, where it read as one more chosen value, and the next search was typed onto its end and found nothing.
- `CropModal` clears its frame when another file is opened. The frame of the picture before stood over the sentence that the new file cannot be opened.
- `CropModal` tells the size the crop is saved at, in pixels of the picture, where it told the size of the frame on screen.
- `CropModal` says that a picked file cannot be opened as an image and keeps Save closed until the picture was read, where it drew a broken image and handed the file on. It takes `ratios`, the ratios offered: with one there is no choice to draw. `addToast` (`@simplix-react/headless`) answers the id of the toast, which `removeToast` withdraws.
- `CrudList.Search` asks once the typing pauses (`pause`, 300 ms by default), and at once on Enter, when the field is left and when it is emptied. It called `onChange` for every letter, so a word of five letters read the list five times and drew it five times under the typing. A syllable still being composed counts as typed. `usePageSizeChoice`, `PageSizeProvider` and `browserPageSizes(prefix)` keep how many rows a page of a list holds for a reader, by the size the lists start with: every visit started again at the default.
- `NumberInput`, and `Input` of `type="number"`, give up the focus when the wheel turns over them, so the page scrolls. The browser stepped the value of a focused field instead and held the page still: somebody who typed 50 and scrolled on to the save button saved 47.
- A rich-text field whose editor file was lost a second time also offers the page loaded anew and says what that costs (`plateEditor.loadFailedAgain`, `plateEditor.reloadPage`): a file a deploy replaced never came back on a retry. The `failed` part of `LatePartSlot` is told whether the part was fetched again.
- A dropdown filter of `FilterBar` opens with the focus in its search box, except on a touch screen, and Enter pressed ahead of the server's answer picks its one row. The focus stayed on the button, so a name typed straight away went nowhere and Enter closed the list.
- A rich-text field whose editor file did not load says so in its own place, with a button that loads it again (`plateEditor.loadFailed`), and its value stays. The failure took the whole screen with it, and what was typed in the form.
- `DatePicker`, `DateRangePicker` and `TimePicker` take `aria-invalid`, which `FormFields.DateField`, `DateTimeField`, `TimeField` and `DateRangeField` pass on, so a refused date is marked as every other refused field is.
- `ComboboxField` with `serverSearch` picked the first row of the search before when Enter followed the typed text at once, so a person nobody named was chosen. Enter pressed ahead of the answer now waits for it and picks where the answer is one row; of several the reader chooses, and typing on, moving in the list or closing it forgets the press. `createEntitySearch` answers `loading` from the first key on, not from the end of its pause, leaves what is picked out of an answer that does not find it (at its head it was what Enter took), and keeps the name of what is picked while its row is read by its id. A pick empties the caller's search with the box. A faceted filter with `onSearch` picks nothing before its answer either, and its answer stands ahead of what is already picked.
- The control of a choice the form refused carries `aria-invalid` (`ComboboxField`, `CountryField`, `CurrencyField`, `TimezoneField`, `TreeSelectField`, `MultiSelectField` and `TreeMultiSelectField`), as a text field does: a screen reader read the error and never that this control was the one refused.
- A number typed or pasted with its calling code in a `PhoneField` takes the country the code names. `+1 (415) 555-0132` in a field that stood on Korea was written under +82 as digits of a Korean number, and an unfinished one could pass as a whole Korean number. Until it is a whole number, the text stays as it is typed.
- A record keeps its place while a dialog stands open over it (`useHoldRecordPlace`): turning a tablet or narrowing the window past a phone's width mounted the record anew, and the dialog of its command closed with what was typed in it.
- The lists that open a panel with a search box in it carry the field's name and tell what a search left: `ComboboxField`, `MultiSelectField`, `TreeSelectField`, `TreeMultiSelectField`, `CountryField`, `CurrencyField`, `TimezoneField`, `PhoneField`, `FacetedFilter`, `AdvancedSelectFilter`, the facets of `FilterBar`, `SearchPopover` and `IconPicker`. The panel had no name and the search box had its placeholder alone, and a reader who listens heard neither how many rows were left nor that there were none. The panel and the list are named by the field's label and the search box by 「Search {{label}}」 (`field.searchIn`); once the typing stops, a status says 「3 in the list」 (`field.listedCount`) or the list's own sentence for none, and says nothing while the rows are not the answer yet (`loading`, or `aria-busy` on a `CommandList`). Both keys are new in English, Korean and Japanese. The search box of `ComboboxField` is a `combobox` (it was a `searchbox`), with `aria-expanded` and `aria-autocomplete`.
- The active row of `ComboboxField` and `MultiSelectField` stays where the arrow keys put it when the list scrolls under a resting pointer: the row that came under the pointer took it back. The pointer picks a row when it moves.
- The search box of `AdvancedSelectFilter` is worded in the reader's language, where it read 「Search …」 in English.
- `ComboboxField` goes on naming the chosen value on its trigger while a search answers without it. It read the name from the rows it was handed, so with `serverSearch` the trigger went blank as soon as a query left the chosen row out.
- A form field ties its error (or warning) and its help text to its control, the error first, so a reader who comes back to a refused field hears why it is refused: the messages had no id and were spoken once, when they appeared. What a caller describes the control by stays, after the field's own. Content that takes no ids (a file field, an image field, a map) is described through the field's group.
- The buttons a row draws as a glyph are named by the row (「Kim: Edit」, 「Kim: More actions」), in `CrudList` and `CrudTree`: every row's 「⋯」 carried the same name.
- A token refresh that ends after a sign-out or after somebody signed in anew stores nothing: it wrote the old session's tokens back over them.
- An order changed from the keyboard is spoken in the reader's language, by the member's name and its place, in the rows of `CrudList` and the files and images of the attachment fields as in `TreeReorderDialog`: a screen reader read English sentences with the member's key. Each handle is named by its member, an arrow key moves a row by one place where it moved it by 25 pixels, and the files and images are moved from the keyboard at all. `Escape` while a member is held ends the move and leaves the dialog it stands in open.
- The words of a date range in `FilterBar` name the days that were picked. They read a zoned or a date-only bound in the browser's zone, so a reader west of the application's saw a period that began a day early.
- `Calendar`, `DatePicker`, `DateRangePicker` and `DateNavigator` take the day of `DisplayZoneProvider`'s zone for today, where they took the browser's, and move on at its midnight. `Calendar` takes `today`, for a caller whose days belong to another clock.
- `ResponsivePopover`, and with it the date pickers, opens as a dialog in a window at most 500px high too: on a phone on its side half of a calendar stood under the edge of the window.
- `SignaturePad` follows the touch that signs when a hand rests on the pad, whichever of the two came first.
- `FormFields.RadioGroupField` with `direction="row"` breaks its options into further rows where the width ends. Its row never broke, so the options past the edge of a dialog stood outside it.
- `SignaturePad` gives no picture for a dot or a finger that slipped: the ink has to reach 16 pixels across or down.
- `SignaturePad` follows its width. Its canvas was sized once, so a phone turned to the side to sign, or a resized window, drew the strokes away from the finger, and a stroke past the old width drew nothing and still gave a picture. The strokes stay where they were drawn, made smaller only where the new width would cut them.
- The loading circle of `CrudDetail` is whole and clear of a row of tabs. It stood in the middle of the content, which is as low as its padding or its tabs until the record is read: it was cut above and below, or lay over the words of a tab. The content has a least height while it loads (`min-h-44`), and the circle stands at one distance from its top and in view over a record longer than the panel.
- `FormFields.FileField` draws its rows while a message arrives beside them. Its rows stood in a CSS container that nothing queried, and Chrome leaves a container inside a `fieldset` undrawn when its content changes in the frame that adds the message: a file that failed was said under the field and its row, with the ways to retry and to delete it, was gone.
- `FormFields.FileField` says once that a file failed where the server gave no reason: its row repeated the words of its state under it.
- **`@simplix-react/ui`**: a day of the calendar is read whole (weekday, day, month, year) and today by `aria-current`; it was read as its number alone unless it was closed or marked. `DatePicker` and `DateRangePicker` take `aria-labelledby`, which reads the field's name and then what is chosen, and with a `<label htmlFor>` alone what is chosen is the trigger's description.
- `createI18nConfig`: a file of texts that did not arrive is asked for again, and `i18nReady` waits for the language on screen alone, with two seconds for the others, which are drawn when they arrive. One English file a connection broke off for kept an application read in Korean from starting.
- `PhoneField` gets its calling code after a connection that broke off. The load of the phone library and of the countries that failed once was kept as failed until the page was loaded again: the field stood at 「+?」 and a number typed as at home was refused by the server. A number typed before the library arrived is written under the country of the field once it does.
- A dialog or a sheet keeps the keyboard when the element that held the focus goes away. One that closes after its opener was removed or disabled gives the focus to the dialog under it, where it was left on nothing and the next Tab went to the page behind, whose buttons could then be pressed. A Tab pressed while nothing holds the focus goes on from the place where it stood, to what replaced the element where something did. A sheet that works beside its page (`modal={false}`) no longer takes the focus from what the reader moved on to when it closes.
- A `Button` that goes off (`loading`, `disabled`) while it holds the focus keeps it: it is `aria-disabled` until the focus leaves it and `disabled` from then on. The browser takes the focus from a button that becomes `disabled`, so a keyboard reader who pressed 「Save」 stood nowhere while the work ran. A test that focuses such a button and selects `:disabled` also has to select `[aria-disabled="true"]`.
- `TimePicker` closes its list, and `LocationPickerField` its results, once the focus has arrived at the next field. Removed during the blur, the list made a dialog around the field take the focus to itself, and Tab went back to the top of the dialog instead of on. The box a time list scrolls in left the tab order, where a browser puts a scrolling box whose rows take no focus: Tab from the minutes went into it, and the list closed under the focus.
- `TreeSelectField` and `TreeMultiSelectField` are worked with the keyboard as a tree is: the arrows, Home and End move among the rows, Right and Left open and close a branch or go to its parent, and Enter in the search box picks the one node the typed name finds, or goes to the first of several. The expanders left the tab order, the chosen node says that it is chosen (`aria-current`), and spaces around a searched name are ignored.
- `TimeRangeSelector` draws a count under the window it was read for alone. After another window was picked the bars of the one before stood under the new axis until the answer, where a press picked an empty slice: the strip draws a placeholder now, and only a second read of the same window keeps its bars. A failed read says that the counts could not be loaded, a count nobody answered is no longer written as 0, and the retry leaves the focus on the strip.
- `IconPicker` opens at the category of the chosen icon with the icon marked and in view, and at the first category where none is chosen, in place of a random hundred that changed at each opening. Its search also finds the icons of a category by its name in the reader's language, always looks through every category, and the box says that names are English. A custom `iconsList` is read by its own categories.
- A file whose only address is a public one of another origin is saved under its own name instead of opening in a tab: it is read first (up to 50 MB) and saved from the page. Where the storage lets nobody read it, the file is larger or no answer begins in three seconds, it opens in a tab as before.
- An open form keeps its place in `ListDetail` when the window crosses 768px (a phone turned, a window narrowed), and an open date picker keeps its overlay: another place mounted the form anew, and what was typed was gone without a question. The next view is placed by the width of its moment.
- An open record of `ListDetail` is at least 18rem high, and the page scrolls to it: in a window as low as a phone's on its side, a form had no room between its head and its footer.
- An hour typed into the time box of `DatePicker` and `TimePicker` is read as the reader means it: on a 12-hour clock 14 is two in the afternoon, 0 is midnight and 12 typed with no half of the day chosen is noon. A number no clock shows (99) is not taken and a sentence says so, where it was rounded to the nearest hour the box had (14 became 12) and a time nobody typed was saved.
- `CodeInput`, the phone field, the time boxes and the clock of `TimeRangeSelector` take the full-width digits a Japanese input method types, where they dropped them.
- The clock boxes of `TimeRangeSelector` keep what is typed while they are edited and are named by their hour and minute, and its strip follows the width of its card: a width that changed while the page was in the background was missed, and the bars ran past the card and off their ticks.
- The year and the month boxes over a calendar are named (「Year」, 「Month」) for a screen reader.
- Japanese and Chinese text breaks by the rules of its language in the parts that keep a Korean word whole (`break-keep`): a clause of a language without spaces was one word under it, which left its box or started a line with 、. `EmptyState` breaks a word wider than itself.
- Forced colors (the high contrast of Windows): what a part states by its background is drawn again in system colours. A control that cannot be pressed is in GrayText, the chosen tab has a line and another chosen control a box, a switch has its thumb, a gauge its bar, and a card and a button an edge. A status dot, a swatch and a share of a chart keep their colour.
- `PopoverContent` is never taller than the room the window leaves on its side and scrolls inside, with 8px to the edge: a long list ran past the window, where nothing scrolls.
- The toolbar of the editor no longer stands over what an app floats above the page (a call, a toast): the editor is a stacking context of its own.
- A country the browser has no name for (XC, XO) is no longer offered by its code, and one named in English alone reads its English name.
- A flag has a hairline around it wherever it is drawn, so Japan's on a white ground is no longer a red dot.
- A record that is not there is told in a state of its own (`common.notFoundDescription` under the title) by `QueryFallback`, where it was one grey line. `QueryFallbackPaneProvider` (new) names the component that draws a `QueryFallback` standing in the place of a whole pane, so a host that opens forms in a dialog or a side pane keeps the pane's title and its close button while the form's record is read and when it does not come; `CrudDetail` and `CrudForm` take the name away from what they hold.
- `recordIsAbsent` (`@simplix-react/api`) is true for the answer a SimpliX controller gives a record that is not there: 200 with an envelope of type `FAILURE` that names no code. It was read as a failed read, so a screen told the reader to try again shortly for a deleted record.
- A file downloaded from `FileField` or `ImageField` that could not be saved says so in a toast (`file.downloadFailed`, new in English, Korean and Japanese), where the button did nothing; the picture viewer's download uses `fetchDownloadUrl` as the file row does. `downloadAttachment` answers whether an address was handed to the browser, and an address of another origin opens beside the page (`target="_blank"`), where the browser ignored `download` and left a form half written.
- An app starts in a browser that blocks site data ("block all cookies", some in-app browsers), where reading the name `localStorage` throws a `SecurityError`, `typeof localStorage` included, and `createI18nConfig` failed before anything was drawn. Every use of the web storage goes through the functions above: the locale detection, `createAccessPolicy` and `requireAccess`, `localStorageStore`, `sessionStorageStore` and `createRememberMe` (which hold the tokens in memory there, so the reader stays signed in until a reload), `createLocalQueryStore`, the column widths of `CrudList` and `stopMocking`, which no longer rejects where the browser refuses to name its service workers. `createOidcClient().signIn()` throws `SIGN_IN_FAILED` with the new `signInFailure` `storage-refused` instead of leaving for an issuer whose answer it could not match, and a refresh with `lockName` runs without the lock where the browser refuses the Web Locks API.
- `UIProvider` places a design's stylesheets after the page's own stylesheets wherever those stand: after the last stylesheet link of the body when the page names its stylesheet there, and at the end of the head otherwise. A page that paints its start state first moves its stylesheet link to the end of the body; the design stylesheets, appended to the head, then came before the application's rules, declared the cascade layers `properties, components, utilities` ahead of `theme, base`, so that `base` beat every utility (all padding gone), and lost the ties they win when they follow (the console's dark menu ground gone).
- `StreamProvider` (`@simplix-react-ext/simplix-boot-stream`) closes its connection when its page is left (`pagehide`) and connects again when the page is shown from the back/forward cache (`pageshow` with `persisted`), where the `EventSource` of a page the browser kept stayed open: over HTTP/1.1 six such pages held the six connections of the origin and every request of the page in front waited for seconds. Leaving counts no retry and schedules no reconnection; the return asks a new ticket, announces a new session, sends the subscriptions to it and moves `connectionStatus` through `"reconnecting"` to `"connected"`, so a restored screen reads again as after a reconnection. A tab that is only hidden keeps its connection, and mock mode and a `disabled` provider listen to nothing.
- A list page that draws no new form or no edit form no longer opens an empty pane for an address that names one (`?mode=new`, `?id=…&mode=edit`). `useCrudNavigation` takes `{ forms: { new, edit } }`: with no form to draw, `new` is read as the list and `edit` as the record's detail from the first render, and the address is rewritten to match with `replace`, so Back does not return to it; every other key of the address stays. `drawnCrudView` is the judgement, `ListDetail.ViewSwitch` draws the record for an edit view it was given no `renderEdit` for, and the pages `simplix-react scaffold` lays down (`crud-page.hbs`, `tree-crud-page.hbs`) state the forms an entity without a create or an update operation lacks. A page with both forms is laid down line for line as before.
- A form that holds a multi-line multilingual field (`I18nTextareaField` and the other fields that draw the language column inside the control) no longer opens scrolled down to that field. The column kept its current language in view with `scrollIntoView`, on its first draw too, which scrolls every scrolling ancestor: the form body and the page. The column now scrolls itself alone, by the least distance that shows the row (`scrollWithin`), so nothing outside it moves, on mount or when the language changes.
- `simplix-react validate` judges an FSD layer import by where it leads, where it matched the text `widgets/` or `features/` anywhere in the path: a relative import is resolved against the importing file and is reported only when it lands on or inside the module's own `src/widgets` (or `src/features`), so the translation file of a namespace named after a layer (`../../locales/widgets/en.json`) and a folder of that name inside a lower layer (`./widgets/cell` under `shared/`) pass. An import of the layer folder itself (`../widgets`) is now reported, a bare import is reported when it starts at the source root with the layer (`widgets/bar`, `@/widgets/bar`, `src/widgets/bar`), and another package's subpath (`@scope/other-module/widgets`) is not this module's layer.
- `CrudList` and `CrudTree` keep their columns and row actions after the pane they stand in grew, as when a form beside the list closes. The width a table needs was learned by comparing the drawn table with the container width held in state, which a `ResizeObserver` fills one render after the layout changed: a table stretched over the grown pane read as wider than its container, and since a learned width is never unlearned, columns stayed dropped and the row actions folded at widths that hold the whole table, until the page was reloaded. A width is now learned only from a table measured against the width its container has at that moment, and the list's `data-overflowing` mark reads the container the same way.
- The buttons that open and close a branch in `TreeSelectField`, `TreeMultiSelectField` and `TreeMoveDialog` are named by `tree.expand` and `tree.collapse`, as in `CrudTree`, and the button that folds a collapsible section (`CrudDetail.Section`, `CrudForm.Section`) by `common.expand` and `common.collapse` (new in the `ui` locales). They read "Expand" and "Collapse" in every language.

## [0.3.21] - 2026-12-23

### Fixed

- `@simplix-react-native-ext/kiosk` ships the Android source of its native module, `SimplixKioskModule`. Its `expo-module.config.json` names the class, but an ignore rule of the repository (`modules/`) kept the file out of every release, so an Android build from the published package or from a fresh checkout had no Lock Task Mode module.

## [0.3.20] - 2026-12-21

### Added

- `FileFieldConfig` takes `typeRefusalMessage`: the sentence `FileField` and `ImageField` show when a picked file's extension or MIME type is not allowed, in place of `file.validation.extensionNotAllowed` and `file.validation.mimeNotAllowed`.
- `FileFieldConfig` takes `deleteOnSave` (default `false`). When `true`, removing a stored file from `FileField` or `ImageField` only drops it from the field value and calls no delete request, and the delete confirmation is not shown; the server removes the file when the record is saved. A file uploaded in the same form session is still deleted at once, and removing one that is still uploading aborts the upload.
- `FormFields.FileField` and `FormFields.ImageField` take `selectedLanguage` and `onLanguageChange`, a controlled pair as on `I18nTextField`: the description dialog opens on the language the form edits in instead of the first of `languages`.
- `FormFields.FileField` takes `onUploadingChange(uploading)`, called with `true` when a file starts uploading and with `false` when none is uploading any more, or when the field unmounts during an upload. A form uses it to hold its save while an upload is on its way.

### Changed

- `fetchBlobUrl(attachmentId, { thumbnail: true, size })` of `createFileFieldApi` asks `{base}/{attachmentId}/thumbnail?size=<size>` (128 when no size is given), the one square size the option names, in place of `?width=<size>&height=<size>`. A server that reads `width` and `height` reads `size` instead.
- A file's row in `FileField` and `ImageField` shows its description, in the language the description dialog opens on (`selectedLanguage`, else the first of `languages`), after the size on the same line with the whole text as its title, so a row is as tall with a description as without one (slots `file-list-item-facts` and `file-list-item-description`); an empty description draws nothing. `FileListItem` takes `description`, and `FileSection` takes the required `descriptionLanguage`.
- With `deleteOnSave`, a description saved in the description dialog of `FileField` or `ImageField` is held on the file's record in the field value and calls no `updateDescription`, so the form's save delivers it and a form left unsaved drops it, as a held removal is.
- The unsaved-changes dialog reads `common.unsavedDescription` without a question, and its `common.discard` button reads 「저장하지 않고 나가기」 (ko), "Leave without saving" (en) and 「保存せずに移動」 (ja). Its stay button uses the new key `common.keepEditing` (「계속 편집」, "Keep editing", 「編集を続ける」) in place of `common.cancel`.

### Fixed

- The description dialog of `FileField` and `ImageField` keeps the text of every language typed when its language is switched while the form hands it `selectedLanguage` back: it starts afresh only when it opens, no longer on every redraw.
- The description dialog of `FileField` and `ImageField` no longer closes over a refused save: it waits for the save, keeps the text typed and says why, in the server's sentence or `file.description.saveFailed` (new in the `ui` locales). `useFileAttachment().updateDescription` rejects every refusal, a refused session after `onAuthError` included.
- A direct upload (`FileFieldSource.directUpload`) no longer sends the delete request after the server refused `upload-complete` with a 4xx other than 408, 425 and 429: the server has already removed the attachment, so the delete answered 404. A failed transfer, a cancel and any other failure of the completion still send it.

## [0.3.19] - 2026-12-19

### Added

- `TreeSelectField` and `TreeMultiSelectField` take per-node rules, so one tree can hold several kinds of node (organizations as folders, the staff under them as the picks): `getIcon` draws an icon before a node's name, in its row and its chip (slot `field-tree-icon`), in place of the built-in folder; `isBranch` names a folder even with nothing under it; `isSelectable` makes a node one that only opens on its name, with no checkbox, and one with nothing under it reads as shut (no hover, `aria-disabled`, the `tree.nothingToPick` tooltip when `isBranch` names it a folder); `getDisabledReason` shuts a node with its reason as the row's tooltip, never row text (an empty string shuts it with no tooltip). A field given none draws and picks as before.
- `TreeMultiSelectField` with `maxCount` draws the count of picks against the cap, `3 / 5`, in a pill under the tree (slots `field-tree-limit`, `field-tree-limit-count`), named `tree.pickedOfMax` for assistive technology.
- `TreeMultiSelectField` `getChipLabel` takes the count of items a fully picked branch's one chip stands for, so a caller can read it as 「영업1팀 3명」; the unit is the caller's.
- `mergeTree` builds one tree from a tree of groups and a flat list of items hung under the group each names, child groups first, then items. `filterTreeWithAncestors` takes `withDescendants`, keeping the whole subtree of a match.

### Changed

- A search in `TreeSelectField` and `TreeMultiSelectField` keeps everything under a matching node, so a search that names an organization shows its people; it kept only the matches and their ancestors.
- `TreeMultiSelectField` `leaf-cascade` counts as a branch's leaves only the items that can be picked. A branch whose pick would pass `maxCount`, or that holds nothing to pick, is shut, and so is an unpicked node once the cap is reached; the reason is the row's tooltip (`tree.overLimit`, `tree.nothingToPick`, `tree.limitReached`), never row text, and a shut row takes no hover highlight. A stored id the tree no longer offers as an item keeps a removable chip.

## [0.3.18] - 2026-12-17

### Added

- `FilterBar` takes `chips`, the caller's quick filters. They stand with the chips of the applied filters in one group (slot `crud-filter-bar-badges`), set apart by a rule (`crud-filter-bar-badges-divider`), between the count and the tools while the row holds every group at its natural width, and on a line of their own under the row once it does not, so the count and the tools never move. A narrow frame can set the two kinds on lines of their own through `crud-filter-bar-badges-break`. The applied filter chips moved from the trailing group into this one.
- `createI18nConfig` returns `detectedLocale`, the locale its `detection` found or `undefined` when it found none, so an app that learns a better default later (a server's default language) moves to it only when the reader named none. `createNativeI18n` returns no `detectedLocale` (its result is `Omit<I18nConfigResult, "detectedLocale">`): the native detection runs inside `i18nReady`, after the call returns.

### Changed

- Under an `ActionBarStackProvider stack` (a phone's screen) a bar with only the standard group (delete, commit, close) fills its line and shares it evenly, as a stacked bar does, instead of keeping its natural width at the end of the row.
- `ActionBar` keeps one line off a phone: when its two groups would meet it folds leading actions into the 「⋯」 menu from the end (the `low` ones first), and takes two lines only when even the menu alone cannot stand beside the standard group. It took two lines first and folded only when the leading group could not hold a line of its own. A phone (`ActionBarStackProvider stack`) still takes two lines whenever something leads.
- A one-line `ActionBar` group keeps its natural width (`shrink-0`), so a window widening from a phone's width no longer reads the buttons' widths squeezed and leaves the two groups touching.
- The location dialogs of `DetailLocationField` and `LocationPickerField` stay centred and as tall as their content on a phone-width window (`fillPhone={false}`), instead of an inset frame that left a band of nothing under the map.
- A `CrudTree.Table` too narrow for its table draws the way a narrow list draws its rows: it keeps its first two columns, folds every row action into the one 「⋯」 button and menu a list card uses (`RowActionCell` `fold="all"` `large`), and lays the table out fixed at the container's width, so a deep name ends in an ellipsis rather than pushing the actions past the edge. The tree measures the drawn table as a list does and draws in full again once the container holds it; a tree whose table fits is drawn as before. `getActionColumnWidth` takes `large`, the width of a card's 40px 「⋯」 with the strip's border and the cell's padding.

## [0.3.17] - 2026-12-17

### Added

- A list's row actions fold into one 「⋯」 button (`RowActionCell` `fold`, `ActionFold`) when its table is wider than the list: the list measures the drawn table and folds the actions before it drops a column, so the decision holds for any column count. A folded action keeps its glyph, its name and the reason it is disabled, and `getActionColumnWidth` takes the fold. A card folds every action into one 40px 「⋯」 (`RowActionCell` `large`, `row-actions-strip-button large=true`); a single action stays a button of its own. A card draws its selection box before its title, where the table draws it at the row's start. `common.moreActions` names the button in Korean, English and Japanese.
- `ActionBar` draws the footer of a record, a form or a window in one pattern: the record's own actions in a leading group (`actions`, `ActionBarAction`), the standard group of delete (`remove`), commit (`confirm`: edit, save, register) and the way out (`exit`: close, cancel) joined at the end, in that order. Delete and commit are soft fills of their hues, a leading action to press first (`tone: "emphasis"`) fills with the commit hue and one hard to take back (`tone: "caution"`) takes the delete ink; the hues are the tokens `--action-confirm`, `--action-confirm-ink`, `--action-confirm-foreground`, `--action-remove`, `--action-remove-ink`, `--action-soft-fill` and `--action-soft-line`, with values of their own in the dark theme. Too narrow for one line, the bar takes two, the leading group first and each line shared evenly; a leading group too wide even for a line of its own folds its actions into a 「⋯」 menu opening upward, the `low` ones first. `layoutActionBar` and `foldToFit` are the layout's decision. A leading action can be a form's submit (`type: "submit"`, never folded) and can draw its icon alone (`iconOnly`). `ActionBarStackProvider` makes every bar under it take two lines whenever it has a leading group, for a phone. A held button keeps its line and its size beside its neighbours.
- The row actions' column of a list table is pinned to its end edge (`ColumnSizing` `pinned: "end"`, `columnPinProps`): a table wider than its list scrolls sideways under it with its content uncut, and while more of the table lies past it the content fades out into the row's colour just before the column. The scroll region draws no end-edge fade over a table with a pinned column, so its buttons stay sharp.
- A filter of `FilterBar` takes `required`: the list always holds a value for it, as for a scope the endpoint reads one of and has no "all" for. Its chip draws no remove button, its field in the popover no clear button, and clearing the filters removes the other filters and keeps its value. The clear controls show only while a filter that can be cleared is active.
- `CountryField` takes `locatable`, `true` by default. Set `false`, it draws no button beside it that picks the country of the reader's time zone, for a value the reader's own location says nothing of (a visitor's nationality).

### Changed

- `CrudDetail.DefaultActions` and `CrudDetail.ActionFooter` draw an `ActionBar`: Delete, Edit and Close joined at the end in that order, Close drawn even where the header holds one, Back leading the record's own actions (`actions`, which the bar can fold) and `children` drawn ahead of them as they are. `ActionFooter` takes `leadingActions` beside its `actions` nodes. The slots `crud-detail-action-footer-row`, `crud-detail-close-action` and `crud-detail-actions-group` are gone.
- `ConfirmDialog`, `CrudDelete`, the unsaved-changes guard, the tree's move and reorder dialogs, the attachment's delete and description dialogs, the image viewer and the location picker lay out their buttons as the bar does: a delete or a discard is the standard group's delete beside Cancel, a save is its commit, and any other confirmation leads, filled (`AlertBarActions`, `alertBarAttributes`, `ALERT_BAR_BUTTON_STRUCTURE`). Radix still focuses Cancel when an alert panel opens.
- `EmptyState` fills what its container leaves and stands in the middle of it both ways: in a flex column it grows into the free height (`flex-1`, `self-stretch`), and its badge, title and description stay centred. Its room above and below is a padding of 16px (12px at `sm`) and two spacers of 48px (8px at `sm`) that give way first when the container is short, so a short card no longer pushes the statement out over what follows it; the padding is kept and the statement never shrinks. A container that is not a flex box sizes it as before, 64px (20px) above and below.
- The empty and failed states of a list table (`CrudList.Table`, `CrudList.Empty`, the reason card) grow with the list, so a list given a height draws its empty state in the middle of that height.

### Fixed

- The narrow `TimeRangeSelector` names its preset menu 「기간」, "Range" and 「期間」 (`timeRange.window`), where it showed the English default "Window" in every language.
- The time axis of `TimeRangeSelector` drops the label before the last when the two would touch, where it drew 「00:0000:00」.
- A `TimeRangeSelector` narrower than its preset row is one line of 28px controls: the calendar button naming the selected range, set with 「현재」 and as wide as the range it names, and a preset menu at the end. The presets were a native select, which a phone draws in 16px text and so taller than the calendar, and the range ran under it and covered the calendar and 「현재」. The menu also holds 「Expand to selection」 and 「Clear selection」.
- `TimeRangeSelector` names the selected range inside its calendar button at every width, a rule setting the glyph apart from the range, where the wide bar drew the range in a badge of its own before the calendar.
- A picker opened from a field on a phone-width window (`ResponsivePopover`, the date picker's calendar among them) is centred and as tall as its content, where it filled the screen and left most of it blank. `DialogContent` takes `fillPhone` for this.
- A selected card is tinted as a selected table row is, where it was ringed in the accent.
- `TimeRangeSelector` clears a selected window with a small 「×」 beside the range, between it and 「Now」 (`time-range-clear`), and draws no 「Custom」 chip: a window no preset names lights none of them. The calendar and 「Now」 meet without a gap, and the narrow bar writes the range without the current year. The from and to fields open their calendar under the field on a phone too (`DatePicker` `popoverOnPhone`, `ResponsivePopover` `popoverOnPhone`).
- A list's server read keeps the page it has while the request for a changed filter, sort or page is in flight (`adaptOrvalList`), where the rows went blank and the total read 「-」 between two counts.
- A row-action button of the clarity design, in a table as in a card, carries a hairline on the card colour, apart from a pointed or selected row's grey.
- The clarity design draws a list's total as a large figure between a muted 「Total」 and unit, centred on the line of the chips after it and ruled off from them.
- `TimeRangeSelector` writes a range within one year without the end's year, joined by an en dash (「2026. 12. 10. 21:00 – 12. 17. 21:00」).
- The country code of `PhoneField` and the detect button of `CountryField` and `TimezoneField` are as tall as the input beside them in a `size="sm"` field of the clarity design (36px), where they stayed 32px.
- `FileField` hands its allowed MIME types and extensions to the file chooser (`accept`), so a field limited to PDF offers PDF files first. The upload still checks each file against both lists.

## [0.3.16] - 2026-12-15

### Added

- `--upload` and `--upload-soft` (the theme colours `upload` and `upload-soft`) are the colour of a file on its way to the server: the turning mark and the bar of an upload, and the control of `FileDropzone` that opens the picker. They stand apart from the primary and from the destructive red of a failed upload, and a product theme overrides them.

### Fixed

- A dialog with nothing between its header and its footer draws no body and one rule, where it drew an empty band between two rules. The delete confirmation of `FileField` and `ImageField` was drawn so.

### Changed

- A row of `FileField` and `ImageField` (`FileListItem`) draws the file's name over one line of facts: its size, "Uploading" while it is on its way, "Upload failed" in the destructive tone when it failed. An upload turns a mark beside the name and moves a bar along the row's lower edge. The size badge and the percentage are no longer drawn, and `UploadProgressBar` takes `label` where it took `showPct`.
- A `FileField` that holds one file (`maxAttachments: 1`) draws that file where the dropzone stood, with no section header and no drag handle, and offers the dropzone again once the file is deleted. The dropzone and a row are equally tall, and the bar of an upload lies along the row's lower edge, so the field keeps its height empty, uploading and filled. `FileSection` takes `bare` for this.
- `UploadProgressBar` moves a third of its track across it while its value is 0, so an upload whose transport reports no progress until it is complete is not drawn as a bar standing still.
- `FileActionButton` is an outlined icon button named by a tooltip of its own scope, the retry of a failed upload in the destructive tone, and the preview is an eye.
- `FileDropzone` opens the picker from an upload icon in the upload colour beside its title, in place of the primary button at its end. The Korean, English and Japanese title reads "Upload file", and the size limit "Up to {{size}} each".

## [0.3.15] - 2026-12-14

### Fixed

- `LocationPickerField` searches for a place when the user presses Enter or the search button, where it sent a Nominatim request 300 ms after every keystroke, which the public server's usage policy forbids. It says when nothing was found and keeps its results open while the focus stays inside the search.

## [0.3.14] - 2026-12-11

### Added

- `openapi[].i18nEndpoint` of `simplix.config.ts` states the server-relative path of the i18n messages endpoint, over the profile's. The CLI hands it to the profile's `i18nDownloader` as a fourth argument, and the SimpliX Boot plugin downloads from it, where it read `/api/v1/dev/i18n/messages` alone.
- `RouterAdapter` takes `buildHref`: the address a browser opens for a route, under the path the router is mounted at. `createTanstackRouterAdapter` provides it from the router's `basepath`.
- `simplix-react meta` checks every tag against the naming conventions its hook names are read from: `tag-form` (`<namespace>.<Entity>`, no controller class name), `entity-in-address` (each address spells the entity), `hook-name-collision` (no two operations of a tag resolve to one name) and `base-single-read-beside-id-read` (a tag does not hold a parameterless read of one record beside a read by id). Each violation is a warning and generation proceeds; `--strict-conventions` exits non-zero and generates nothing, and `--check-only` runs the checks and writes nothing (`simplix-react meta --offline --check-only` checks the committed snapshot). `--strict` still fails on unclaimed tags only, and tags in `meta.ignoreTags` are not checked.
- `createBootAuth` takes `userInfoEndpoint` (default `"/user/me"`, joined to `basePath`), the address `authClient.userInfoFn` reads, and `createAuthMock` takes `userInfoEndpoint` and `permissionsEndpoint` (default `` `${userInfoEndpoint}/permissions` ``), where both were fixed at `/user/me`.
- `OpenApiNamingStrategy` takes an optional `locatesEntity(context)`, which the `entity-in-address` rule reads, and an optional `entitySpellings(entityName)`, the spellings its message names; `simplixBootNaming` implements both.
- `FileFieldSource` takes `directUpload`: `createFileFieldApi` then uploads a file straight to the storage, where it posts it to the server as multipart. It asks `POST {base}/upload-ticket` with `{ fileName, mimeType, fileSize }` for an `AttachmentUploadTicket` (`{ attachmentId, url, method, headers, expiresAt }`), sends the file to the ticket's `url` with its `method` and `headers` and no auth header, and confirms with `POST {base}/{attachmentId}/upload-complete`, which answers the record the multipart upload answers. Progress stays at 99 or below until the confirmation answers. When the transfer or the confirmation fails or is aborted, it calls `DELETE {base}/{attachmentId}` without the cancel signal and throws the error again; a delete that fails as well does not replace that error. `AttachmentTransport` takes `put`, the transfer with progress and cancel; without one the file is sent with `fetch`, which reports no progress before the end. A source without `directUpload` uploads as before.
- `FileFieldSource` takes `directDownload`: the `FileFieldApi` `createFileFieldApi` builds then carries `fetchDownloadUrl`, and the file field's download saves the file from an address the server names, where it fetched the file as a blob. `fetchDownloadUrl` asks `POST {base}/{attachmentId}/download-ticket` (no body) through the mutator for an `AttachmentDownloadTicket` (`{ url }`) and answers the ticket's `url`; it rejects when the ticket carries none. `downloadAttachment` takes `fetchDownloadUrl` and prefers it over `fetchBlobUrl` and `url`: it saves the address with an `<a download>`, so the browser downloads the file by itself and nothing is held in memory. A failed ticket request saves nothing. Thumbnails and previews are read as before, and so is a source without `directDownload`.

### Changed

Hook names change (the bullets below). After updating, for each domain package `simplix-react meta` generates:

1. Run `simplix-react meta`. It rewrites the generated endpoints, hooks and mock handlers under the new names, but it leaves an existing `crud.config.ts` as it is, and the scaffolder takes a hook name from `crud.config.ts` before Meta. Either run `simplix-react meta --force`, which writes the `crud.config.ts` of each domain the run generates again from Meta and discards whatever was edited in it by hand, or rename the changed hooks and role keys in `crud.config.ts` yourself.
2. Where a hand-kept `src/mock/index.ts` calls the generated handler factories (an entry `simplix-react meta` leaves alone because it holds overrides), follow the factories that now take a store. A read whose role became `list` or `delete` (the attachment routes) makes its entity store-backed, so `create<Entity>Handlers()` becomes `create<Entity>Handlers(store)` and the entry no longer type-checks until it passes one: `const siteProfileAttachmentStore = createMockEntityStore<FileListResponse>([], "attachmentId")`, `siteProfileAttachmentStore.reset()` beside the other resets, and `...createSiteProfileAttachmentHandlers(siteProfileAttachmentStore)`.
3. Regenerate the screens, and follow the renamed hooks in hand-written code.

- The SimpliX Boot naming spells a plural by the word's ending only, where it appended `s`: a consonant and `y` take `ies`, `x`, `ch`, `sh`, `ss`, `us` and `is` take `es`, any other final `s` is kept, everything else takes `s`. `listVisitorCompanys` → `listVisitorCompanies`, `listApprovalInboxs` → `listApprovalInboxes`. No word list is kept, so `Quiz` → `Quizs`, `Axis` → `Axises`, and `Canvas` or `Alias` stay as they are. This applies to `simplix-react openapi` as well.
- `simplix-react meta` names a parameterless read of one record `get<Entity>`, where it named it for a collection; the role stays `getAll`. With the plural above, a project sees one change: `getAllSiteSettingss` → `getSiteSettings`. Only `simplix-react meta` does this; `simplix-react openapi` keeps `getAll<Entities>`. A tag that also holds a read by id keeps `getAll<Entities>` for its base read, since the read by id owns `get<Entity>`, and the convention check reports the tag.
- The SimpliX Boot naming finds the entity in an address across path parameters and scope segments, and reads a plural last word as the entity, so the parent's words after a parameter are no longer read as an action. Names of every method change with it, and so do some roles: `getAgreementDocumentAttachmentDocumentAttachmentList` → `getAgreementDocumentAttachmentList` (role `documentAttachmentList` → `list`), `deleteAttachmentAgreementDocumentAttachment` → `deleteAgreementDocumentAttachment` (role `deleteAttachment` → `delete`), `getStaffCallRecipientRecipients` → `getAllStaffCallRecipients`. Where the address spells the entity more than once, the entity is the first spelling a parameter or the address end follows, else the last one: `/audit/event/{id}/events` is the sub-path `events` of the event (`getEventEvents`), and `/user/admin/user/{id}` reads the second `user` (`getUserAdminUserById` → `getUser`). A parent's id before the entity still counts where a rule asks whether the address names one record: `PATCH /user/{id}/profile` stays `updateUserProfile`, and `GET /site/{siteId}/zone/tree` stays the subtree. This applies to `simplix-react openapi` as well.
- The SimpliX Boot naming finds an entity with a digit or an acronym in either address spelling: a digit or an acronym may be joined to the word beside it or written apart, so `OAuth2Client` is found at `/oauth-2-client` (the backend generator's spelling), `/oauth2-client` and over segments (`/oauth2/client`), and `SSOProvider` at `/ssoprovider` and `/sso-provider`, where neither was found. A read under such an address is now named for what it reads: `GET /oauth-2-client/statistics` was `getAllOAuth2Clients` (role `getAll`), the entity's base read, and is `getOAuth2ClientStatistics` (role `statistics`); the entity part of a name is still built from the entity name. Two ordinary words are still written apart, and a name holding another character (`Visit_Type`) is found only at its own kebab case (`visit_type`), as before. This applies to `simplix-react openapi` as well.

### Fixed

- A file field's row whose upload failed shows the error's message only where it is a response's own sentence (`serverMessage(error)`), and the translated `file.uploadFailed` otherwise, where it showed any `message` the error carried: a transport failure (`Failed to fetch`, an error an `AttachmentTransport` throws for a transfer that did not reach the storage) and a status-only message (`HTTP 403`) no longer reach the screen. The retry follows the same rule. A transport that rejects for a storage status sets `status` and `statusOnlyMessage(status)` as the message; `createFileFieldApi`'s own `fetch` transfer does so, where its message was `Attachment transfer failed with status <status>`.
- `StreamProvider` (`@simplix-react-ext/simplix-boot-stream`) forgets the session id when its connection closes: when `disabled` turns on (a sign-out), when the connection drops and when the provider unmounts. A subscription sync now waits for the next connection's own session, where a sign-in as another account in the same tab sent one `PUT .../sessions/{id}/subscriptions` with the previous account's session, which the server refused. The provider sends no close call: the server ends a closed connection's session after its grace period (30 s by default).
- `StreamProvider` (`@simplix-react-ext/simplix-boot-stream`) sends a failed subscription sync again, where it read neither the response nor a rejection and the screen stayed "connected" while receiving nothing. A response that is not 2xx and a request that rejects are failures: the request is sent again after 1 s, 2 s and 4 s with the subscriptions registered at that moment, and the fourth failure in a row reconnects. A `401` or a `403` is neither sent again nor followed by a reconnect. A waiting retry is dropped when the connection closes, the session changes, the subscriptions change, `disabled` turns on or the provider unmounts. The count `maxConsecutiveRetries` caps now returns to 0 when the subscription sync succeeds, where it did when the connection announced its session, so a provider whose sync keeps failing stops at the cap; with nothing subscribed or `subscriptionSync={false}` it still returns to 0 at connect. In mock mode a failed request is sent once, as before. Failures are written to the stream log as `error` entries.
- `extensions/simplix-boot` and `extensions/native` no longer hold a `pnpm-workspace.yaml` of their own. Their packages already belong to the root workspace, and the nested file, which has no catalog, made the install pnpm runs before a script of an extension package print `ERR_PNPM_CATALOG_ENTRY_NOT_FOUND_FOR_SPEC`. The extension roots' `package.json` keep only the version; their `turbo` scripts, which could not run (`turbo: not found`), are removed, and `pnpm --filter` from the root runs an extension's packages.
- `MenuLink` writes the address under the router's mount path in its `href` and opens it for a new tab and a new window, where a copied link or a new tab of an app mounted under a path opened an address the server does not serve.
- The TanStack Router adapter's `navigate` reaches a destination that carries a search or a hash (`/orders?id=7`), which matched no route.
- The mock `simplix-react meta` generates answers a list read whose response is a bare list (`List<FileListResponse>` of an attachment list) with the stored rows as an array, where it answered a page; a caller that spreads or filters the answer threw. A read whose response is a page is still answered through `listPaged`.

## [0.3.13] - 2026-11-30

### Added

- `ComboboxField` takes `suffixReads`: a suffix control that only reads stays enabled while the field is disabled.
- The detail a `ListDetail` opens in a dialog or a drawer is announced by the heading it draws (「Add ...」, the record's name), where every such overlay was named by one fixed word.
- A `Dialog` opened from state, with no `DialogTrigger`, hands the focus back to the element that held it when the dialog opened, where it left the focus on the body.
- `TreeMultiSelectField` takes `revealId`: when the tree opens, the branches above that node are opened and its row is scrolled into view.
- `TreeMultiSelectField` names a chosen node by `getChipLabel` in the `node` selection mode as well, where it named it by its row label.
- The tree search of `CrudTree` takes several words: a row is kept when every word is found in one of its search fields. A search that matches nothing says so in a row of the table (`tree.noMatch`), and the toggle of a row is named in the reader's language (`tree.expand`, `tree.collapse`).
- `TreeReorderDialog` is reordered from the keyboard (Space or Enter picks a row up, the arrow keys move it), names each grip by its row and announces a move in the reader's language by the row's name and its place.
- `usePhoneText` gives the reading form of a stored phone number as text: what the phone cell of a list writes, for the description of an option or a line built from several values. `PhoneCell` writes its number through it.
- `@simplix-react-ext/simplix-boot-utils` gives `readFixture` with the types `Fixture` and `Sparse`: a test writes the record the server answers with by its enum constants and only the fields its case reads, and the fixture is type-checked instead of cast.
- `usePhoneNumber` gives `international`: the stored number as it is written across countries, for reading (`+82 10 1234 5678`). It is the value as it stands while the phone library has not loaded or cannot read it.
- `simplix-react meta` titles a second surface over an entity by the names SimpliX Meta states for its tag (`tags`): the label, the plural and the description. A name the tag does not state is left out of the catalog rather than taken from the entity. A tag the document does not name keeps the entity's names.
- `simplix-react scaffold` hands a tree template two more facts about the entity: whether its tree read takes query parameters of its own (`treeTakesParams`), which decides whether the hook is handed some, the edit read as a request function (`fetchGetForEdit`), for a write made outside the form such as a row moved under another parent, and the query parameter of the order operation that names the parent whose rows are ordered (`treeOrderParentParam`).

### Changed

- The packages that publish their `src` folder publish it without the `__tests__` folders, so an installed package no longer carries the tests of the framework.
- **Breaking:** the command of `@simplix-react/cli` is `simplix-react`. The package no longer installs a `simplix` binary: a script or a document that calls `simplix <command>` calls `simplix-react <command>` instead. The commands, their options and `simplix.config.ts` keep their names

### Fixed

- `simplix-react scaffold` reads the package of an entity SimpliX Meta serves from the domain SimpliX Meta names for it (`packages/domain-<name>`), for the screen and for the holders its detail lists. It searched the schema files for the entity's name, so a second surface over an entity, which has no schema module of its own, was found through the Orval output alone and was generated importing from an empty package once that output was removed.
- `simplix-react meta` moves `src/schemas.ts` of a domain whose entry is the meta output onto the meta schemas, keeping the overrides written under its marker. It left the file re-exporting the Orval modules, so the package stopped compiling when `src/generated/` was removed.
- `simplix-react meta` keeps a preserved seed module compiling when it moves the module onto the meta output: a derived seed (`= [...ids].map(...)`) no longer takes the array appended after it along, so that array's type reaches the import, and a type the module took from the model and still reads (the annotation of a derived seed, the signature of a helper that builds rows) stays imported.

- `simplix-react meta` writes a `toFormData` that puts a file part into the form as it is. It wrote every part that is no `Blob` as text, so the file part React Native's `FormData` takes (`{ uri, name, type }`) reached the server as `[object Object]` and an upload from a device failed.
- `PlateViewer` draws no link toolbar: a value that is only read has no link to insert or edit, and the hidden toolbar's buttons were tab stops of every page that showed a document.
- `TimePicker` and `FormFields.TimeField` draw empty hour and minute boxes while they hold no time, with neither half of the day marked. They drew `12:00 AM` beside a required-field error, so the screen said the field was filled while the form held nothing. The first action on an empty control (a typed digit, a step, AM or PM) commits a whole time, the half that was not chosen filled with zero; `TimePicker` takes `null` as well as `undefined`, and `TimeSelectControl` takes `null` for `hours` and `minutes`.
- `TimePicker` is as wide as what it holds (`w-max min-w-48`). Its fixed 192px cut the minute box off where the AM/PM words are long. `FormFields.TimeField` hands its `className` to the picker as well as to the field, so a screen sets the picker's width.
- Escape while an hour or minute list of `TimePicker` or of a date picker's time is open closes that list and leaves the dialog or drawer around it open.
- `simplix-react check-screen` takes a field the create body requires as met where the statement that builds the form's request body writes it. A form that enters the scope a record belongs to (the site a console reads) has no entry for that field in its field table, and was reported as unable to create a record.
- `simplix-react scaffold` writes a detail no import for a holder that gets no tab. A holder whose list exports no column hook has no tab, and its list hook and access rule were still imported, which a linter reports as unused. A record none of whose holders has a tab is drawn by its sections, as a record without holders is, where it was handed a lone overview tab.
- `simplix-react scaffold` reads an entity from the domain package whose `generated-meta/schema/<entity>.schema.ts` is the entity's own, where it took the first package whose schema mentioned the entity: a screen of an entity another domain nests imported hooks from that other domain

## [0.3.12] - 2026-11-26

### Added

- `@simplix-react/gantt-core`: a project scheduling engine with no runtime dependency. It schedules forward from a project start or backward from a finish over working calendars with exceptions and work weeks, the four dependency types with lag and lead, the eight constraint types, deadlines, manual and automatic tasks and summary tasks; computes early and late dates, total and free slack and the critical path; saves baselines and measures variance; finds overallocated resources and levels them; splits tasks, adds recurring tasks, holds custom fields and totals costs with overtime and dated rates; reschedules uncompleted work to the status date, computes earned value, lists the changes between two versions of a plan and merges two edited versions of one; inserts another plan as a subproject and changes a recurring task's rule; edits a plan through pure operations with an undo history; and reads and writes Microsoft Project XML. Its tests schedule plans saved by Microsoft Project 2002 to 2019 and compare the results with the saved ones; the package README lists what those plans cover
- Storybook reads the workspace packages from their TypeScript source, so an edit shows up without building the package first
- `@simplix-react/gantt`: a Gantt chart built on the engine and on `@simplix-react/ui`. A task table with inline editing sits beside a timeline with drag to move, resize, set progress and draw links; the chart shows the critical path and a saved baseline, has a resource sheet and a resource usage screen, edits project settings, calendars and custom fields, shows work and cost, exchanges rows with the system clipboard, exports a paginated PDF, prints the whole plan scaled to the page, moves between cells and moves tasks from the keyboard, lists schedule conflicts, marks today, the status date and the ends of the plan with coloured lines and name tags, filters, sorts, groups and searches its rows, colours and labels its bars, draws a progress line, shows a network diagram, a calendar, a resource graph and a task usage table, opens read-only, stores and restores its layout, keeps its timeline in reach on narrow screens, where the views take a line above the commands and the commands that do not fit move into the menu, shows the table or the timeline alone, scrolls under a finger wherever it goes down and drags what a finger rests on, keeps its bars filled in contrast themes, saves and opens plan files, merges another reader's changes and asks about the ones that conflict, draws dependency lines with curved corners, undoes and redoes every edit, reports each edit as a list of changed records, draws only the rows on screen, and ships English, Korean and Japanese
- `@simplix-react/process-core`: a procedure as data, with no runtime dependency and no UI: the definition format and its validation, conditions over the facts of a case, the reading order, the layout of lanes and of one column, editing operations with undo, and the comparison of two versions. A reading keeps the steps and acts a case leaves out in their place or folds them
- `@simplix-react/process`: a procedure drawn from its definition on `@simplix-react/ui`: steps and acts on a grid of lanes with jumps, parallel runs, repeats and conditions, laid out as one column in a narrow box. It marks a running case, draws what a case leaves out faint in its place or folds it, filters and highlights lanes, and keeps the editor and the comparison of two versions under `@simplix-react/process/edit`, so a screen that only draws a procedure loads no editing code. It ships English, Korean and Japanese
- The documentation is published in English under `docs/en` and in Korean under `docs/ko`, with a Korean `README.ko.md` beside every README. Its diagrams are SVG figures in both languages, and `node scripts/check-docs.mjs` checks the links, the language pairs and the names a code example imports
- A documentation site: `node scripts/build-docs.mjs` assembles the guides, the package READMEs and the figures of both languages into a Docsify site, and the `Deploy Documentation` workflow publishes it to GitHub Pages with one folder for each version and a version selector

### Changed

- `@simplix-react/ui`: a `ListDetail` dialog with no `dialogHeight` fits its content up to the ceiling of the shared dialog frame, the window less a margin (`100dvh - 2rem`), and sets no `85vh` ceiling of its own
- `@simplix-react/ui`: the close control in the head of `CrudDetail` and `CrudForm` is 28 by 24px with a 14px glyph and sits on the head's first line, level with the controls a head holds at its top, in the classic and the clarity design
- `@simplix-react/ui`: the panel shape of `ListDetail` leaves 16px between the list and the detail card, the gap a page leaves between its stacked cards, and its resize handle stands in the middle of that gap. The list keeps no padding toward the handle, so its scrollbar is drawn inside its own edge
- `@simplix-react/ui`: the resize handle of a `ListDetail` drawer or dialog stands just inside the surface's side edge, with its rule running through its grip. The grip is drawn faint at rest and whole on hover, press and keyboard focus (`DetailResizeHandle` `edge`)
- `@simplix-react/ui`: the head of `CrudDetail` is set apart from the body by a rule, as the head of `CrudForm` and of a dialog are
- `@simplix-react/ui`: `CrudDetail.DefaultActions` marks its row `bare` when all it would hold is a close the header already draws, and the row, its rule and the footer around it are then not drawn

### Fixed

- `@simplix-react/cli`: the store of merge bases under `.simplix/generated` takes the project root from the generator that writes the file. It read the root from the working directory, so a generator given another root kept its bases in the working directory's project

## [0.3.11] - 2026-10-08

### Changed

- `simplix init`, `add-domain`, `add-module` and `openapi` generate projects that develop from source. Every entry point declares `types` at its `source`, so `tsc` and editors read a workspace package without building it, and `tsup` no longer emits declarations. `pnpm dev` runs `turbo run dev:app` and starts only the apps, where it used to build every package first and rebuild them on each save through `turbo watch`; `pnpm build` runs `turbo run typecheck build`. In `turbo.json`, `dev:app` and `lint` depend on nothing, `typecheck` depends on `^typecheck`, and `concurrency` is `"4"`
- Generated projects use TypeScript 7 and drop `baseUrl`, which TypeScript 7 removed. An Expo app stays on TypeScript `~5.9.3`, because the Expo CLI reads `tsconfig` paths through the compiler API that TypeScript 7 does not ship. The framework itself still builds with TypeScript 5.9, whose declarations TypeScript 7 reads
- `simplix validate --fix` moves an existing project to this setup: an entry without a `source` gets one (the `src` path it already points at, or the `src/<path>/index.ts` or `.tsx` its `dist` output was built from), entry `types` and the top-level `types` point at `source`, the `dts` setting leaves `tsup.config.ts` even when it spans lines, `turbo.json` and the known root `dev` and `build` script forms are rewritten, a root script that starts an Expo app first builds the packages the app reads (`turbo run build --filter=<app>^...`) and one that exports it first runs the typechecked build of the app and its dependencies, `baseUrl` leaves each `tsconfig.json` with its `paths` rewritten relative to the `tsconfig`, the catalog TypeScript and any TypeScript below 7 that a workspace package pins itself move to 7 (run `pnpm install` afterwards), and an Expo app is pinned to the Expo TypeScript. Each fix edits only the value it changes and keeps the file's formatting, so a second run finds nothing. What the files give no basis to rewrite is reported instead: other `turbo watch` scripts, an entry whose `src` file cannot be found, and a `baseUrl` other than `"."` without `paths`, which bare imports may lean on
- `simplix validate --fix` moves `react` and `react-dom` out of a shared package's `dependencies` into `devDependencies`, with a `>=18.0.0` peer dependency, instead of adding the peer next to the dependency. A package that installs its own React can load a second copy beside the app's, which breaks hooks and context. The wide peer range lets one package serve a web app and a React Native app on different React minors. The fix, and the `"type": "module"` fix, now edit `package.json` in place instead of rewriting the whole file

### Fixed

- The CLI writes real dependency versions into generated projects. Its version map was collected from the framework's `package.json` files as written, so 0.3.10 generated `"typescript": "catalog:"` and `"zod": "catalog:"` into projects whose catalog has no such entries, and `pnpm install` failed; the build now resolves each catalog reference
- `simplix init` writes the demo app's `src/app/auth/index.ts` when auth is enabled, which it is by default. The app providers and the access policy import `auth` from it, but no template produced the file, so a new project failed to type check and its dev server could not load the providers
- `AccessProvider` accepts the policy `createAccessPolicy()` returns for the built-in adapters. Its `policy` prop asked for `AccessPolicy<DefaultActions>`, while the adapters and `createAccessPolicy()` default to `string` actions, so passing that policy failed with TS2322 and a generated app with access control did not type check. The prop now takes `AccessPolicy<string, string>`, the type the context and `useAccess()` already expose, and still accepts a policy narrowed to `DefaultActions`
- The demo app that `simplix init` generates type checks before its route tree exists. `src/routeTree.gen.ts` is written by the TanStack Router Vite plugin, which `simplix init` does not run, so `pnpm typecheck` failed on a new project, and `pnpm build`, which type checks and builds in parallel, failed whenever the type check ran first. The app's `typecheck` script now runs `tsr generate && tsc --noEmit`, with `@tanstack/router-cli` on the same range as `@tanstack/router-plugin`

## [0.3.10] - 2026-10-01

### Added

- `useStreamApi()` and `useStreamStatus()` in `@simplix-react-ext/simplix-boot-stream`: the stream's subscribe functions, and its connection status and session, each on a context value that a heartbeat never replaces. `useStreamContext()` is unchanged and still carries `lastHeartbeat`

### Fixed

- `CrudList.Table` keys its rows by `rowId` when one is given. Rows were keyed by index, so a row arriving at the top shifted every other row's key and re-created its cells
- `useStreamSubscription` no longer re-renders its caller on every stream heartbeat; it reads the subscribe functions through `useStreamApi()`

## [0.3.9] - 2026-08-31

## [0.3.8] - 2026-08-24

## [0.3.7] - 2026-08-18

## [0.3.6] - 2026-08-18

### Fixed

- `useCrudPageState` accepts every `ListDetailVariant`, so a page that passes the variant it gave `ListDetail` compiles. `"drawer"` joined the variant type in 0.3.5 while the hook still named `"panel" | "dialog" | "page"` inline, and a consumer holding a `ListDetailVariant` could no longer call the hook at all — the two unions now share one source. The hook reads the variant only to decide whether the detail offers a close affordance, which `"drawer"` takes like a panel

## [0.3.5] - 2026-08-18

## [0.3.4] - 2026-08-10

## [0.3.3] - 2026-08-10

## [0.3.2] - 2026-08-04

### Added

- `Popover.Anchor` is a registered UI component, reachable through `useFlatUIComponents()`. A field box that holds controls of its own positions the popover from the box while a button inside it triggers

### Fixed

- `usePageHeader` now publishes on every render of its caller, so an action in the page header reflects the state it was written against. It re-registered only when `title`, `description`, or `metadataKey` changed, which froze `actions`, `metadata`, and `center` at the values of the render that last changed one of those three — a save button installed disabled never enabled, and a period selector never moved its highlight. Consumers worked around it by encoding the state into `metadataKey`; that is no longer needed and the field goes back to meaning what it says. The header is held in a store the header chrome subscribes to rather than in provider state, so publishing no longer re-renders the page that published and the dependency list that caused the freeze is gone
- Popover-backed select fields (`ComboboxField`, `MultiSelectField`, `TreeSelectField`, `TreeMultiSelectField`, `CountryField`, `CurrencyField`, `TimezoneField`) no longer put a control inside their popover trigger. The trigger is a real `<button role="combobox">` — reachable by Tab, opened with Enter or Space, closed with Escape — and the clear, expand, and chip-remove buttons are its siblings. The trigger was a `<span role="combobox">` holding those buttons, which left it out of the tab order entirely and gave assistive technology a control nested inside a control
- `CrudList` row presses that start in the selection cell, the row-action cell, or the drag-handle cell no longer reach `onRowClick`. A list wired to both selection and a detail panel opened the panel when a row was ticked, because the whole `<tr>` carried the handler and the caller could not tell which cell a press came from. Covers the table, the card mode, and the reorderable variants of both
- Every user-facing `aria-label`, `title`, and placeholder in `@simplix-react/ui` resolves through the `simplix/ui` catalogue. Row selection, pagination, the column toggle, the display-order sort, the filter clear and remove buttons, the wizard steps, the map and date navigators, the number and signature inputs, and the language selector carried English string literals, so a screen reader announced them in English whatever the locale

## [0.3.1] - 2026-08-03

### Changed

- Every export condition of every package now points inside the published `dist`. The `source` conditions on `@simplix-react/ui`, `@simplix-react/calendar`, and `@simplix-react/headless` named `./src/...`, which the tarball does not ship; a consumer running `resolve.conditions=["source"]` against the registry build therefore resolved nothing. Raw-source resolution is no longer offered — a linked checkout is consumed through its `dist` like every other package

### Fixed

- `@simplix-react/ui` exports `./theme.css` as `./dist/theme.css`. The `style` condition pointed at `./src/theme.css`, a path the published tarball does not ship, and Tailwind resolves CSS with `conditionNames: ["style"]` — so `@import "@simplix-react/ui/theme.css"` failed to resolve in every consumer installing from the registry

## [0.3.0] - 2026-08-03

### Added

- Server-search mode for `FilterBar` faceted filters — `onSearch` (debounced via `searchDebounceMs`), `loading`, `selectedOptions`, and `footer` on `FacetedFilterDef`, plus the exported `FacetedFilterOptionDef` option type. Eager `options` keep working unchanged
- `FieldWrapper` accepts a render-function child that receives `{ id, labelId }`, so a custom control earns an accessible name — `id` on a labelable control, `aria-labelledby={labelId}` on a composite (radio group, date picker); a plain-element child is named by the wrapping fieldset. `FieldControlProps` and `FieldWrapperChildren` are exported
- `List.Column` `minWidth` floors a column's width and lets long free-text ellipsize instead of stretching the table; `useContainerWidth` is exported
- `CrudDetail` default actions accept `deleteLabel`; `FilterBar` accepts `countLoading`; `CrudListFilters` carries `isLoading`
- i18n keys `list.totalCountUnknown` (`@simplix-react/ui`) and `accessibility.selectTimeSlot` (`@simplix-react/calendar`)

### Changed

- Form fields, icon-only controls (row actions, toolbar and map buttons, close/clear affordances), and the calendar's time-grid slots now carry accessible names so assistive technology announces them; a custom `FieldWrapper` override must resolve a function child by calling it with `{ id, labelId }`
- `ListTotalBadge` and `FilterBar` show `Total —` while the first page is in flight instead of claiming `Total 0`; `CrudDetail`'s delete action is a labeled button rather than an icon-only one
- Boot attachment upload/download failures reject with an `ApiResponseError` carrying the server envelope's `message` / `errorCode` / `errorDetail` (was a bare `HTTP <status>` error); `.status` is preserved

### Fixed

- Lists no longer report a paused or retrying query as "no data" — `ListHookResult` carries `isPaused` / `failureCount`, `EmptyReason` gains `"unavailable"`, and `CrudList` / `AssignmentPanel` / `EntityList` render "the list could not be loaded"
- Queries no longer stay paused forever after a missed `online` event — `@simplix-react/react` exports `startOnlineStatusSync` / `resyncOnlineStatus`, which repair React Query's cached connectivity flag from `navigator.onLine` at boot and on `visibilitychange`; the project template wires the sync into generated apps
- Clear and remove affordances nested inside a filter or date-picker trigger are lifted to sibling buttons, so no interactive control nests inside another
- CLI mock update handlers compile for a singleton resource whose DTO declares no id field

## [0.2.1] - 2026-03-17

### Added

- `@simplix-react/form` package with TanStack Form integration and derived form hooks
- `@simplix-react/auth` package with authentication middleware (Bearer, API Key, OAuth2)
- `@simplix-react/access` package with CASL-based authorization (RBAC/ABAC) and React bindings
- `@simplix-react/ui` package with CRUD UI component library (list, form, detail, tree, filters)
- `@simplix-react/api` package with Orval mutator singleton for domain packages
- `simplix-react` meta package for single-dependency installation
- `simplix-boot` extension with Spring Boot adapters (auth, access, CLI plugin, utils)
- Auth rehydration, user management, auto-refresh scheduler, and helper utilities
- Access `normalizeRoles` helper and string-based `isSuperAdmin` support
- UI base components: Dialog, Table, Tabs, Switch (with size variants), BooleanBadge, empty state cards, map components
- CRUD filters, tree views, layout improvements, and wireframe comments
- Editor template and improved form template for CLI scaffolding
- Shared UI components and `resolveBootEnum` utility
- Error utilities and improved CRUD dialog layout
- `scaffold-crud` and `init-ui` CLI commands with Handlebars templates
- Per-domain mock toggle with `MockDomainConfig`
- `customizeApi`, path params helpers, and CRUD role types in contract
- `EntityHooks` type alias for React hooks
- Domain translations and locale picker hooks for i18n
- Expanded `DEFAULT_LOCALES` to 84 languages
- CLI plugin registry for extension integration
- `.npmrc` with `public-hoist-pattern` for pnpm compatibility
- MIT license
- Sample petstore store module
- Comprehensive test suites: CLI (fsd-rules, import-rules, config-loader), form hooks, mock handlers, UI (364 tests across 34 files)

### Changed

- Renamed `deriveHooks` to `deriveEntityHooks` and restructured core packages
- Replaced PGlite with in-memory mock store in mock package
- Simplified generic type constraints in contract to use defaults
- Extracted hook factory functions in react package and exported `DerivedHooksResult`
- Exported `DerivedFormHooksResult` and simplified `deepEqual` in form package
- Extracted helper functions in `createAuthFetch`
- Decomposed CLI openapi command, entity extractor, and i18n validator
- Restructured CLI openapi pipeline, scaffold-crud, and templates
- Restructured CLI openapi modules with plugin registry; removed boot presets
- Split UI base components into categorized subfolders
- Consolidated `kebabCase` helper to shared `case.ts` utility
- Extracted boot code to extensions directory and consolidated fetch implementations
- Unified empty state cards for error, no-filter, and no-search in UI
- Switched test runner to vitest across all packages
- Comprehensive framework improvements from review

### Fixed

- Broken documentation links and packages table in README
- Stable branch-based source links instead of commit hashes in API docs
- CLI mutator regeneration when strategy mismatches config
- Boot API enum object resolution in CrudList cell rendering
- Page header actions and ListDetail dialog layout in UI
- ESLint config for simplix-boot packages and i18n lint error

### Removed

- Obsolete SCIP analysis report
- Stale build artifacts from src directories

## [0.0.1] - 2025-06-01

### Added

- Initial monorepo setup with pnpm workspaces and Turborepo
- `@simplix-react/contract` package for Zod-based type-safe API contracts
- `@simplix-react/react` package for derived React Query hooks
- `@simplix-react/mock` package for auto-generated MSW handlers and PGlite repositories
- `@simplix-react/i18n` package for i18next-based internationalization
- `@simplix-react/testing` package for React Query testing utilities
- `@simplix-react/cli` package for project scaffolding and validation
- Shared ESLint and TypeScript configurations (`config-eslint`, `config-typescript`)
- Unified build, typecheck, lint, and test scripts via Turborepo
