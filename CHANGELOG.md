# Changelog

All notable changes to `@neural-ui/core` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

<!-- next release -->

## [2.6.1] - 2026-12-29

### Fixed

- NumberInput edits currency amounts without symbols, grouping or padded zeros. Home and End move the caret during currency editing, and malformed pasted currency no longer joins digits across a symbol. Blur restores localized formatting without rounding the model.

## [2.6.0] - 2026-12-22

### Added

- Tooltip accepts Angular templates with the trigger as the implicit and named context. Plain strings remain escaped. Dynamic content updates the overlay position and existing descriptions are preserved.

## [2.5.9] - 2026-12-21

### Changed

- OrderList and PickList allow unselectable rows to move via arrows or drag handles. PickList includes them in move-all actions while keeping them out of selected-only transfers.
- Range sliders reserve 44 px for touch interaction and keep the visible thumb at 18 px.

## [2.5.8] - 2026-12-20

### Fixed

- Stepper now announces the visible step number, title and description in order, preserving the completed state.
- ColorPicker and InlineEditor now include the displayed colour or text in the trigger’s accessible name as the value changes.

## [2.5.7] - 2026-12-20

### Fixed

- VirtualList preserves the requested scroll position when global styles apply transitions to its spacers.
- Table group buttons use the projected header as their accessible name when a custom template is provided.
- ImageViewer and Gallery now handle Escape as soon as the preview opens, even before the toolbar receives focus. Closing restores focus to the trigger.

## [2.5.6] - 2026-12-19

### Fixed

- Menu ignores hidden and disabled items and separators during programmatic activation.
- Autocomplete omits the form name when none is set, so submitting a form no longer sends a field named `null`.
- TreeTable keeps the requested virtual scroll position when global CSS transitions are enabled.
- Table marks deferred query controls for hydration only when the server rendered them.

## [2.5.5] - 2026-12-19

### Fixed

- FileManager names each rename and remove action with the file name. TreeSelect uses valid checkbox states, and MegaMenu omits unset link attributes.
- CascadeSelect announces the current value. Dock exposes badge information, Kanban describes card details, Calendar includes visible agenda notes, and TimelineGrid and Uploader retain visible text in accessible names.
- Table clears explicit searches, keeps column resizing available during reordering, positions advanced filters in view and preserves scroll position while remote rows load.
- DateInput keeps keyboard focus across month boundaries. Date and time panels scroll on short screens, and InlineEditor and Dialog actions remain clickable.
- DragDrop reports accepted pointer drops before drag completion. Kanban limit badges and Table query actions have improved contrast.

## [2.5.4] - 2026-12-16

### Fixed

- Tree checkboxes now reflect the selection of enabled children up to the root. Selecting the last child checks the parent, and clearing a child updates affected ancestors. Unloaded branches stay partial.
- TimelineGrid highlights only the hovered 24px edge above or below a scheduled item. Sticky labels adapt to narrow containers so the first activity remains clickable.
- Accordion applies equal top and bottom padding to expanded content and still collapses fully.

## [2.5.3] - 2026-12-16

### Fixed

- PickList and OrderList now place the drag handle before the item label, with a larger touch target and a muted handle on disabled rows. Reorder buttons remain on the right.
- OrderList separates the filter from the items and skips the pointer-only drag handle during keyboard navigation.

## [2.5.2] - 2026-12-15

### Fixed

- InlineEditor and Table now use the same outlined edit icon and respect the optional icon resolver.
- Password now draws a complete iris in the crossed-out eye for Hide. The Show icon is unchanged.

## [2.5.1] - 2026-12-13

### Fixed

- Tree preserves the full scroll height of virtualized lists so the last node is reachable. A visible node stays reachable with Tab after scrolling. Non-virtual trees retain their spacing.

## [2.5.0] - 2026-12-12

### Added

- PDF Viewer displays a local PDF with page search, zoom, download and printing. Configure a same-origin PDF.js worker.
- Barcode Scanner reads images and requests camera access only on demand.
- JSON Editor validates the complete document before applying nested edits. Watermark overlays a decorative text pattern.
- Saved Views names and restores immutable state. Applications decide how to persist or export it.
- Data Importer supports opt-in cell correction. Uploader accepts an optional chunk transport with pause and retry from the last acknowledged offset during the current session.

## [2.4.0] - 2026-12-12

### Added

- Signature Pad records pointer strokes and exports PNG images. QR Code generates scalable SVG symbols locally with the optional `uqr` peer.
- File Manager supports folder navigation and controlled requests for file operations. Applications own persistence and permission checks.
- Data Importer maps and previews CSV, TSV and XLSX columns before confirmation. Install the optional `read-excel-file` peer when using this entry point.
- Table accepts a clipboard rectangle when `editingOptions.paste` is enabled. The new `pasteResult` output delivers one validated batch or a rejection without changing consumer data.

### Fixed

- Rejecting a replacement file invalidates the previous import and any pending read. The preview includes the first invalid row even beyond the initial sample.
- File Manager focuses its editor and restores focus on close. Actions identify the file they affect.

## [2.3.6] - 2026-12-12

### Fixed

- Tour pauses when the active target is hidden and resumes the same step if the target returns while the tour remains open.
- Scheduler reports an invalid time zone and recovers when a valid zone is supplied.
- Dialog close buttons and Number Input step buttons use Spanish labels with the Spanish locale.

## [2.3.4] - 2026-12-08

### Fixed

- Tour keeps its spotlight and guide aligned when surrounding content moves the active target.

## [2.3.3] - 2026-12-03

### Fixed

- Scheduler preserves accepted recurring-series edits when the user changes the editing scope and saves again.

## [2.3.2] - 2026-12-02

### Fixed

- Select autofocuses its search field inside the overlay and moves only its own virtual viewport when navigating to an option.
- TreeTable commits the actual search or filter value from a native change event, including when no input event precedes it.
- Color Picker keeps the user's new focus when its overlay dismisses and localizes the empty state, sampling errors and color validation in Spanish.
- Rich Text Editor keeps focus transitions inside the component within the same edit visit.
- Table restores an immediate search value rejected by its owner and preserves the caret when the owner accepts it.

### Changed

- Reduced Button styles and Select's initial code, which also reduces the Pagination bundle.
- Reduced Table's initial grouping and export footprint while preserving server-rendered groups and loading export serialization on demand.
- Kept Table search drafts and column resize gestures in the deferred query controls.
- Added regression coverage for keyboard navigation, dialogs and overlays, controlled state, projected templates, forms, and pointer handling.

## [2.3.1] - 2026-12-02

### Fixed

- Table commits on blur only when focus leaves the cell editor, so the Cancel button can discard changes.
- Rich Text Editor exposes a single accessible name per toolbar button, including when it shows a fallback glyph.
- URL state keeps outstanding filters during overlapping navigations, preserves fragments and returns the first value of a repeated query parameter.
- Virtual List keeps a tall row stable when scrolling to its nearest visible position.
- Uploader preserves literal dollar signs in filenames in rejection messages.
- Rich Text Editor preserves prose containing attribute names and comparison signs in quoted titles.
- The theme manifest and typed presets include the existing semantic button overrides, medium radius and semibold weight. The image cropper also uses the medium radius when a theme omits the override.
- The error summary skips a delayed focus request if the form has cleared the corresponding error.
- Tree restores keyboard focus when collapsing a branch removes its focused child.
- TreeTable focuses the first editable cell when it is opened with F2, even before its deferred editor has loaded.

### Changed

- Pagination binds its page-size selector directly to the applied value and still yields changes to the parent.
- Button tones and Dialog placements share equivalent style declarations.
- Select shares equivalent focus, scrollbar, and validation message styles.

## [2.3.0] - 2026-12-02

### Added

- Form error summary with links to invalid controls, including controls in closed steps.
- Versioned Table view capture and restoration against the current columns.
- Priority-based Toolbar overflow for constrained containers.
- Copy-to-clipboard directive that reports the result of a write.
- Section navigation for the page or a scrollable panel.
- Optional measured row heights in VirtualList.
- FilterBuilder and ImageCropper harnesses for consumer tests.
- Weekly Scheduler series with time zones, omissions, and edits to a single appointment or the series.
- Scheduler appointment templates can render different content and actions for each displayed date.

### Fixed

- Scheduler closes the editor after creating an appointment, keeps keyboard focus when a recurrence is skipped, and supports editing series anchored in skipped daylight-saving hours.
- Table drops saved sort and filter settings when the current columns no longer offer those operations.
- Form error links retain the current page URL under a custom application base.
- Hidden Toolbar measurements stay outside the scrollable area, and section navigation refreshes when sections are reordered.
- Mention keeps suggestions closed after Escape when the browser delivers a delayed selection event.
- Uploader shows localized, readable file statuses.
- ImageCropper uses available space more efficiently on narrow and short screens.
- Scheduler, Table advanced filters and page jump, and Tree search reuse the corresponding Neural UI form controls.

## [2.2.0] - 2026-12-01

### Added

- Date and time ranges with two civil endpoints and chronological validation.
- Detail lists with responsive columns and native description-list semantics.
- Image cropping with an adjustable preview and browser-side export.

### Changed

- Toast supports an optional action and pauses timed dismissal while a control has focus.

### Fixed

- DateInput keeps dates and date-time values in the localized format while focused and accepts edits in that format.

## [2.1.0] - 2026-11-23

### Added

- FilterBuilder for composing nested conditions and applying typed filter expressions.
- Scheduler for day and week agendas and appointment proposals across time zones.
- Mention for accepting application-provided suggestions at the message caret.
- Tour for controlled walkthroughs anchored to page elements.
- Phone Input for international dialing, formatting and validation.
- Component harnesses for testing composite controls and overlays.

## [2.0.10] - 2026-11-18

### Fixed

- Table headers keep labels and sorting/filter controls together on one line.
- Table column filter dialogs refit after deferred controls render and stay within the mobile visual viewport, including after horizontal table scrolling.
- Filter dialogs capture focus once, preserve editing while the mobile keyboard opens, and cancel drafts on external scrolling or backdrop gestures without scrolling the restored trigger into view.
- Select panels remain within the visible viewport with an eight-pixel inset while preserving their placement above or below the trigger.

## [2.0.9] - 2026-11-17

### Fixed

- Select defaults, selection summaries and live announcements consistently follow Spanish or English while preserving application-provided labels.
- Multiple selections keep readable chips on narrow screens and expose hidden selections through a responsive overflow count. Select all uses the same visual indicator and row layout as selectable options, with checked, unchecked and indeterminate states.
- Select panels use the available space above or below their trigger without covering it, and scroll their options within that space. Escape and Tab dismiss portaled panels correctly; Escape restores focus without scrolling the page.

### Performance

- Compact Select templates only when Angular proves their semantics unchanged, preserving the existing package size budgets.

## [2.0.8] - 2026-11-14

### Fixed

- Floating labels stay on one line and show an ellipsis when the field is too narrow, while keeping the full accessible label.

## [2.0.7] - 2026-11-12

### Fixed

- Table pagination retains focus while the total page count changes during remote queries.

## [2.0.6] - 2026-11-11

### Fixed

- Stacked number inputs with size small show a 36px field and outline while preserving 24px hit targets for both steppers. The compact control retains focus, validation and floating label styling.

## [2.0.5] - 2026-11-11

### Fixed

- Stacked number inputs show a continuous focus indicator around the field and steppers while the input has focus. Input sizes are consistent across consumers and retain accessible stepper targets.
- Nested accordions keep their own open and closed styling when a parent panel is expanded.

## [2.0.4] - 2026-10-31

### Fixed

- Password controls can shrink inside narrow grid layouts without overflowing in Firefox and WebKit.
- Declarative dialogs follow the browser's visual viewport when a mobile keyboard opens, scrolls or changes orientation. Viewport listeners are removed when the dialog closes or is destroyed.
- Dialog content keeps its trailing padding in WebKit after focus and scrolling, and compact headers preserve room for actions with short landscape keyboard viewports.

### Added

- Declarative dialogs accept a `closeLabel` input for an accessible, localized close button label.

## [2.0.3] - 2026-10-21

### Fixed

- CascadeSelect cancels superseded animation frames and pending focus work when destroyed, preventing detached controls from receiving deferred focus calls.
- DateInput's unselected current-day number and Today action use the theme's semantic text foreground, meeting text contrast requirements across light and dark themes.
- Installation and `ng add` commands in both Core READMEs now follow the package version through the existing documentation synchronization gate.
- Both READMEs use the current Table query, remote-data metadata, key-selection proposals and public templates. Complete Signal Forms, reactive/template-driven forms and TestBed harness examples replace obsolete or incomplete snippets.
- The release gate extracts all 18 TypeScript README examples and compiles their Angular templates against the compiled public package. The former README examples reproduce a failing check.

### Security

- Development tooling overrides Vite to 8.3.4, fixing the launch-editor command execution advisories inherited through Angular's build tooling. This tooling is absent from the consumer npm package.
- Release verification checks the exact npm tarball against a reviewed, explicit consumer file allowlist. Internal reports, tests, backups, environment files and unreviewed artifacts fail independently of size budgets. Source maps remain in their separate, checksum-linked debug artifact.
- Negative release tests exercise forbidden file categories and missing package files. Consumer APIs remain compatible with 2.0.1.

## [2.0.2] - Not published

- The Git tag records a cancelled verification attempt. The npm publish job did not run after outdated README examples were found. The corrected release is 2.0.3; the existing tag is preserved.

## [2.0.1] - 2026-10-14

### Fixed

- Tabs no longer discards the first activation after a touch pan, cancelled pointer gesture or mouse drag. Click suppression is scoped to the completed gesture; a new pointer or keyboard action starts fresh.
- Select multiple-value chips stay compact on touch screens. Inline remove buttons retain a 24px target instead of inheriting the global 44px minimum, labels truncate independently, and chip shapes remain rounded.

## [1.15.0] - 2026-09-12

### Added

- Table selection migration parity: typed none/single/multiple modes, radio and checkbox surfaces, focused controlled row selection, row preselection by `rowKey`, disabled rows, page or filtered/loaded header scopes, granular row events and aggregate select-all events.
- Selection remains key-canonical across immutable row replacement, filters, sorting, pagination, virtual scrolling and server page replacement; server select-all explicitly covers loaded rows only.
- Scope-derived select-all labels distinguish filtered rows from the current page unless a consumer supplies an override. Partial server selections report resolved/canonical counts and hide row-dependent actions when no selected row object is loaded.
- Selection event arrays are isolated, `selectedRows()` is a shallow-frozen projection that preserves row identity, and single replacement emits `selectionChange`, then `rowUnselect(previous)`, then `rowSelect(next)`.

### Changed

- The Select and Multiselect `ng-template` slot contexts retain explicit `ngTemplateContextGuard` typing while
  Angular 21.2.17 does not propagate host component generics into projected template contexts during
  compile-time checks. This is a documented DX limitation; runtime rendering and value mapping behavior
  is unchanged.

## [1.12.1] - 2026-08-15

### Fixed

- Long floating labels wrap to a maximum of two lines across data-entry components.
- Floating labels with leading icons align to the field border once active.
- Long single-line placeholders and field values use ellipsis instead of overflowing.

## [1.12.0] - 2026-08-05

### Added

- Public `@neural-ui/core/testing` entry point with Component Harnesses for the principal interactive controls.
- TestBed, Vitest and Playwright guidance in the bilingual showcase.

## [1.11.0] - 2026-08-05

### Added

- Additive `firstDayOfWeek` inputs for calendar and date input; Monday remains the default.
- Shared touch-target, reduced-motion, forced-colors, safe-area and RTL behavior.

### Changed

- Component styles use logical directional properties, guarded by a release audit.

## [1.10.0] - 2026-08-05

### Added

- Idempotent `ng add`, `theme`, `layout`, `dashboard` and `crud-page` schematics.
- Opt-in compact, comfortable and spacious density presets plus a high-contrast theme.
- Responsive theme builder with copy and SCSS download in the showcase.

## [1.9.0] - 2026-08-05

### Added

- A checked-in public contract snapshot covering package exports, component selectors, signal inputs and outputs, and public design tokens.
- Release gates for README metrics, package linting and published type resolution.

### Changed

- README quality metrics are generated from the tested package instead of being maintained as independent claims.
- The showcase documentation audit now requires every detected public input and output to be documented.
- Package, showcase and Admin Pro descriptions are synchronized with the current full-stack product architecture.
- Historical 1.5.12 through 1.8.13 release notes have been restored from repository tags.

### Fixed

- Accordion headers inherit the public text token in customized and dark themes.

## [1.8.13] - 2026-07-27

### Fixed

- Password fields preserve their rounded borders during browser autofill.

## [1.8.12] - 2026-07-27

### Fixed

- Password floating labels remain positioned correctly during autofill.

## [1.8.11] - 2026-07-27

### Fixed

- Password autofill styling targets the native credential control consistently.

## [1.8.10] - 2026-07-27

### Fixed

- Autofilled form controls correctly float their labels.

## [1.8.9] - 2026-07-27

### Fixed

- Form controls synchronize their visual state with browser autofill.

## [1.8.8] - 2026-07-23

### Fixed

- Select overlays remain aligned with their trigger while the layout changes.

## [1.8.7] - 2026-07-23

### Added

- Password fields support floating labels and forward credential-manager metadata.

### Fixed

- Select overlays use a smaller viewport push margin and align to the select host.

## [1.8.3] - 2026-07-19

### Fixed

- Declarative dialogs with `layout="auto"` now preserve their intrinsic content height instead
  of stretching between fixed viewport insets in Safari and other browsers.
- Declarative dialog centering now uses a safe-area-aware viewport wrapper while preserving
  responsive widths, internal scrolling and stable footers.

## [1.8.2] - 2026-07-19

### Added

- `NeuDialogComponent` now exposes `layout="auto|viewport"` and public CSS tokens for responsive
  heights, safe-area insets, body scrolling, footers and size widths.

### Changed

- Dialogs now use dynamic viewport units when available, WebKit momentum scrolling, stable
  footers and 44px touch targets without requiring `::ng-deep` overrides.

## [1.8.1] - 2026-07-19

### Fixed

- `NeuToggleButtonGroupComponent` now combines its public `disabled` input with the disabled state
  supplied by Angular Forms and applies the resulting boolean to its native buttons.
- `NeuInlineEditorComponent` now propagates disabled state through its internal `FormControl`
  instances, avoiding Angular's reactive-forms warning while keeping its public API unchanged.
- The CVA release audit now rejects reactive controls that also bind `disabled` directly and
  rejects string/null values passed to the native boolean `disabled` property.

## [1.8.0] - 2026-07-17

### Added

- Typed, explicit content-template directives across selection controls, navigation, collections,
  Tree, Tabs, Accordion, Timeline, Calendar and Tags.
- Panel slots for headers, footers, groups and empty states where applicable, while preserving
  the component-owned ARIA, focus and keyboard interactions.
- Rich tag suggestions with `{ label, value, data? }` support while keeping form values as
  `string[]`.

### Documentation

- Showcase examples for every public `ng-template[neu…]` directive, including selection, rich
  menus, timelines and calendar events.

### Changed

- Release verification now runs the unit suite, package build, entrypoint/CVA/bundle audits,
  import and SSR smoke tests, and a published-package content check as one gate.
- CI validates the compiled package through a standalone, zoneless consumer fixture on Angular 19,
  20, 21 and 22 before a release can be published.

## [1.7.6] - 2026-07-15

### Fixed

- Password and masked-input focus states now render on their rounded control boundaries instead of exposing a rectangular native focus outline.
- Password reveal now uses an accessible eye toggle, and card content is clipped to its rounded visual surface.

## [1.7.3] - 2026-07-11

### Fixed

- Browser-only APIs are guarded so package consumers can render through SSR safely.

## [1.7.2] - 2026-07-11

### Changed

- Published the synchronized package and documentation release.

## [1.7.1] - 2026-07-09

### Changed

- Refined the `NeuNavComponent` collapse/expand control into a border-mounted handle while preserving the existing API and collapsed flyout behavior.

## [1.7.0] - 2026-07-09

### Added

- Added peer compatibility for Angular 22 by widening Angular and CDK peer ranges to `>=19.0.0 <23.0.0`.

### Changed

- Relaxed `@ng-icons/*`, `apexcharts` and `ng-apexcharts` peer ranges so Angular 19 projects can resolve compatible dependency lines.
- `provideNeuralUI()` now registers internal Lucide aliases using icon names available across the supported `@ng-icons/lucide` range.

## [1.6.0] - 2026-06-27

### Added

- `NeuRichTextEditorComponent` with sanitized content, configurable toolbar, variables and image validation.

### Fixed

- Icon-only buttons center their icons without clipping SVG content.

## [1.5.12] - 2026-06-10

### Changed

- Published a package metadata and release synchronization update.

---

## [1.5.11] - 2026-06-05

### Fixed

- `NeuSelectComponent` and `NeuMultiselectComponent` panels now use `box-sizing: border-box` and fill their CDK overlay pane, preventing border/content expansion from making dropdowns wider than their trigger.

---

## [1.5.10] - 2026-06-05

### Fixed

- `NeuSelectComponent` and `NeuMultiselectComponent` now pass the measured trigger width to the CDK overlay pane itself, improving dropdown alignment in dialogs and scrollable layouts.

---

## [1.5.9] - 2026-06-05

### Fixed

- Global Neural UI styles now include the required CDK overlay base classes, so floating panels are positioned correctly for consumers that only import `@neural-ui/core/styles`.

---

## [1.5.8] - 2026-06-05

### Fixed

- Floating panels now use Angular CDK Overlay in `NeuSelectComponent`, `NeuMultiselectComponent`, `NeuAutocompleteComponent`, `NeuDateInputComponent`, `NeuSplitButtonComponent`, `NeuColorPickerComponent` and `NeuNotificationCenterComponent`.
- Dropdowns, autocomplete suggestions, date pickers, color picker panels and notification panels are no longer clipped or mispositioned inside modals, transformed containers, cards or scrollable layouts.
- Overlay panels now use viewport-aware positioning with fallbacks and scroll repositioning.

---

## [1.5.7] - 2026-06-05

### Fixed

- `NeuNumberInputComponent` — `floatingLabel` is now disabled automatically when `vertical=true`, preventing an unsupported visual combination. Vertical number inputs keep the static label.

---

## [1.5.6] - 2026-06-05

### Added

- `NeuNumberInputComponent` — added `floatingLabel` support so numeric fields can render an outlined floating label consistent with text, select and date inputs.

---

## [1.5.5] - 2026-06-01

### Fixed

- `NeuCardComponent` — removed `overflow: hidden` and `transform: translateY(-2px)` from hoverable card hover state. The `transform` property was creating a new CSS containing block, causing `position: fixed` panels (e.g. `neu-select`, `neu-multiselect` dropdowns) rendered inside a card to be clipped and invisible. Hover effect now uses an enhanced `box-shadow` instead.

---

## [1.5.4] - 2026-06-01

### Fixed

- `NeuSelectComponent` — panel now opens instantly without position flash. `syncPanelPosition()` runs synchronously before setting `isOpen = true`, so the panel renders directly at the correct `position: fixed` coordinates instead of jumping from a `position: absolute` interim state caused by a `requestAnimationFrame` delay.
- `NeuMultiselectComponent` — same fix applied: position is computed synchronously before the panel is rendered.

---

## [1.5.1] - 2026-05-05

### Added

- `NeuSidebarComponent` — new `collapsed` input for icon-only mode in persistent sidebars (desktop layouts).
- `NeuSidebarComponent` — new `collapsedChange` output for two-way binding `[(collapsed)]`.

### Improved

- `NeuSidebarComponent` — enhanced a11y in drawer mode:
  - Dynamic `role="dialog"` + `aria-modal="true"` when sidebar is in drawer (non-persistent) mode.
  - Focus management: automatically moves focus to first focusable element when opening in drawer mode.
  - Focus trap: Tab/Shift+Tab navigation cycles within the drawer while open.
  - Focus restoration: returns focus to the previously active element when closing the drawer.
  - Updated tests: 7 new test cases for collapsed mode, role/aria-modal, and focus management.

---

## [1.5.0] - 2026-05-05

### Added

- `NeuTreeComponent` (`@neural-ui/core/tree`) — árbol jerárquico interactivo con soporte de expansión, selección simple/múltiple, lazy loading y teclado completo (flechas, Enter, Space).
- `NeuTreeTableComponent` (`@neural-ui/core/tree-table`) — tabla con filas expandibles en árbol, columnas configurables, selección y accesibilidad aria-treegrid.
- `NeuTimelineGridComponent` (`@neural-ui/core/timeline-grid`) — vista de timeline horizontal tipo Gantt con posicionamiento por rango de fechas y scroll libre.
- `NeuKanbanComponent` (`@neural-ui/core/kanban`) — tablero kanban con columnas, tarjetas drag-and-drop (CDK) y callbacks de cambio de estado.
- `NeuImageGalleryComponent` (`@neural-ui/core/image-gallery`) — galería de imágenes con grid, lightbox integrado y navegación por teclado.
- `NeuUploaderComponent` (`@neural-ui/core/uploader`) — componente de subida de archivos con drag-and-drop, validación de tipo/tamaño/duplicados, progreso y mensajes i18n totalmente configurables.

### Fixed

- `NeuUploaderComponent` — los fondos del dropzone y el estado de error ya no usan colores hardcoded (`rgba` fijo), sino `color-mix()` sobre tokens CSS (`--neu-primary`, `--neu-surface`, `--neu-error`); el componente ahora es totalmente compatible con temas oscuros y personalizados.
- `NeuCalendarComponent` — mejoras en la navegación de meses, selección de rango y layout responsivo.
- `NeuSelectComponent` / `NeuMultiselectComponent` — correcciones en sincronización de estado al usar `formControl` en combinación con cambios externos al valor.
- `NeuTableComponent` — se endurece el guard de resize para evitar excepciones en columnas sin ancho definido.
- `NeuSliderComponent` / `NeuStepperComponent` / `NeuPaginationComponent` — ajustes visuales de SCSS para compatibilidad con el sistema de tokens actualizado.

### Improved

- Design tokens (`styles/_tokens.scss`) — se añaden nuevas variables de espacio, radio y sombra para dar soporte a los nuevos componentes sin romper compatibilidad existente.
- La cobertura automatizada se mantiene por encima del 96% statements con 1615+ tests pasando.

---

## [1.4.0] - 2026-05-04

### Added

- `NeuAutocompleteComponent` añade `virtualScroll` y `virtualScrollVisibleItems` para datasets largos, renderizando resultados con `cdk-virtual-scroll-viewport` y manteniendo la navegación por teclado sincronizada con el viewport.
- `@neural-ui/core/modal` exporta ahora `NeuDialogService`, permitiendo abrir diálogos programáticamente sobre la misma base visual y de tamaños que `NeuDialogComponent`.

### Fixed

- Se reforzó el comportamiento interactivo de `NeuSelectComponent`, `NeuMultiselectComponent`, `NeuTableComponent`, `NeuTabsComponent` y `NeuUrlStateService` para reducir trabajo reactivo innecesario y estabilizar escenarios de interacción complejos en navegación, filtros y query params.
- `NeuModalComponent` y `NeuSidebarComponent` endurecen su gestión de foco, scroll y sincronización de estado, reduciendo regresiones en flujos overlay y navegación responsive.

### Improved

- La cobertura automatizada sube a 1615 tests con una instantánea validada de 96.75% statements, 95.67% branches, 94.98% functions y 98.02% lines.
- README, documentación de calidad y ejemplos públicos se alinean con el estado actual de la librería: signals-first, standalone, OnPush, zoneless-oriented y con una base de accesibilidad de alta confianza.

---

## [1.3.2] - 2026-04-17

### Fixed

- `NeuTabsComponent` ya no inicia la captura de puntero cuando la interacción comienza sobre un botón de pestaña, corrigiendo un fallo real en navegador que impedía cambiar de tab en la showcase publicada.
- Se añadió una prueba de regresión para asegurar que los clicks en tabs siguen funcionando aunque exista lógica de drag en la barra.

---

## [1.3.1] - 2026-04-17

### Fixed

- `NeuSelectComponent` y `NeuMultiselectComponent` ahora usan una estructura de trigger válida para el patrón combobox, evitando botones anidados y mejorando la compatibilidad con lectores de pantalla y navegación por teclado.
- `NeuAutocompleteComponent` mejora la navegación por teclado evitando opciones deshabilitadas y expone estados de ayuda y error mediante `aria-describedby` y `aria-invalid`.
- `NeuTabsComponent` corrige la estructura ARIA para renderizar un único `tablist` y mejora la usabilidad de barras de pestañas largas con arrastre horizontal y auto-scroll al tab activo.

### Improved

- Se redujo el trabajo reactivo innecesario en `NeuTableComponent`, `NeuSelectComponent`, `NeuMultiselectComponent` y `NeuTabsComponent` memoizando señales de query params y evitando recreaciones repetidas.
- La accesibilidad base de componentes interactivos se reforzó con live regions, texto auxiliar semántico, estados de error consistentes y mejoras de foco visible.
- La showcase fue alineada con los cambios de rendimiento y accesibilidad: navegación inicial corregida a `/home`, sincronización de título optimizada, demos con configuradores más granulares y documentación validada con build, unit tests y Playwright.

---

## [1.3.0] - 2026-04-16

### Fixed

- Publishing workflow now verifies that the pushed git tag matches the built package version before running `npm publish`.

### Improved

- Quality documentation refreshed across the workspace: README metrics now reflect the current validation snapshot with 1440 passing tests and 96.33% statements coverage.
- Added a formal quality and accessibility status document for `@neural-ui/core`, summarizing architecture alignment, testing thresholds, zoneless readiness and current accessibility confidence.
- Expanded automated test coverage in several complex components, pushing the library-wide baseline above 96% statements, 95% branches and 91% functions.
- README documentation was aligned with the published package structure: dedicated subpath imports, real theme token names, and current release guidance for `@neural-ui/core` 1.3.0.

## [1.2.1] - 2026-04-11

### Fixed

- `NeuMultiselectComponent` — añadido `:focus-visible` en `.neu-multiselect__trigger` para mostrar el anillo de foco en navegación por teclado (paridad con `NeuSelectComponent`).

### Improved

- Todos los comentarios JSDoc y de sección en los ficheros `.ts` y `.scss` de la librería ahora son bilingües (español / inglés) para mejorar la DX de consumidores en ambos idiomas.

---

## [1.2.0] - 2026-04-10

### Added

- `NeuSelectComponent` — nuevo output `(selectionChange)` que emite el objeto `NeuSelectOption` completo (incluyendo el campo `data`) al seleccionar una opción, o `null` al limpiar. El valor del `FormControl` sigue siendo `string`.
- `NeuMultiselectComponent` — nuevo output `(selectionChange)` que emite el array `NeuSelectOption[]` completo al cambiar la selección, o `[]` al limpiar. Los valores del `FormControl` siguen siendo `string[]`.
- `NeuSelectOption` — nuevo campo opcional `data?: unknown` para adjuntar el objeto de origen (p.ej. entidad de la API) sin transformación, accesible vía `(selectionChange)`.
- `NeuSelectComponent` / `NeuMultiselectComponent` — nuevo input `urlParam` (desde v1.1.x) que sincroniza el valor seleccionado con el query param indicado de la URL, con soporte a recarga de página.

---

## [1.1.2] - 2026-04-10

### Fixed

- `NeuSplitButton` — los estilos de los botones (`.neu-button`, variantes y tamaños) ahora se incluyen correctamente en el bundle del componente. El template usa `<button>` nativo con clases BEM, por lo que los estilos de `NeuButtonComponent` se incorporan via `@use` en el SCSS del split-button para garantizar que se inyectan en el DOM independientemente de si `NeuButtonComponent` se usa en la misma página.

---

## [1.1.1] - 2026-04-08

### Fixed

- Corregida la URL del showcase en `README.md` y `package.json` (`homepage`) — ahora apunta a [neural-ui-three.vercel.app](https://neural-ui-three.vercel.app).

---

## [1.1.0] - 2026-04-08

### Added

- `NeuMultiselect` — nueva propiedad `floatingLabel` (boolean, default `false`). Cuando está activa, el label se muestra dentro del campo como etiqueta flotante animada, consistente con `NeuInput`, `NeuSelect` y `NeuTextarea`.

### Fixed

- `NeuSelect` — el label ya no quedaba pegado al borde superior cuando el componente tenía un `placeholder` definido pero sin valor seleccionado. El placeholder ahora se oculta hasta que el desplegable está abierto, igual que `NeuInput`.
- `NeuTextarea` — el label flotante ahora usa el mismo patrón outlined que `NeuInput` (posicionado sobre el borde, con fondo de superficie y padding lateral).

---

## [1.0.0] - 2026-04-08

Initial stable release of `@neural-ui/core`.

### Added

#### Components (40+)

**Forms**

- `NeuCheckbox` — checkbox with indeterminate state and CVA support
- `NeuDateInput` — date/time/datetime-local picker with drum scroll UI
- `NeuInput` — text input with floating label, icons, hint, and error
- `NeuMultiselect` — multi-value select with chips, search, and keyboard navigation
- `NeuRadio` / `NeuRadioGroup` — radio button group with CVA support
- `NeuSelect` — single-value select with search, clearable, and keyboard navigation
- `NeuSlider` — range slider with CVA support
- `NeuSwitch` — toggle switch with CVA support
- `NeuTextarea` — textarea with auto-resize and floating label
- `NeuToggleButtonGroup` — single/multi selection button group with CVA support

**Navigation**

- `NeuBreadcrumb` — breadcrumb trail with custom separators
- `NeuNav` — sidebar navigation with flyout menus and accordion groups
- `NeuPagination` — page navigation with configurable page size
- `NeuSidebar` — collapsible sidebar layout panel
- `NeuStepper` — linear/non-linear step wizard with `next()` / `prev()` API
- `NeuTabs` — tab group with URL state sync and badge support

**Layout**

- `NeuAccordion` — collapsible content panels
- `NeuCard` — card container with header, content, and footer slots
- `NeuDivider` — horizontal or vertical visual separator
- `NeuModal` — dialog/modal with backdrop and keyboard close
- `NeuTable` — data table with sorting, pagination, expandable rows, and CSV export

**UI Elements**

- `NeuAvatar` — user avatar with image, initials, and size variants
- `NeuBadge` — status badge with color variants
- `NeuButton` — button with variants, sizes, loading state, and icon support
- `NeuChart` — chart wrapper (line, area, bar, donut, pie, pareto) via ApexCharts
- `NeuChip` — dismissible chip / tag
- `NeuCodeBlock` — syntax-highlighted code block with clipboard copy
- `NeuEmptyState` — empty state placeholder with icon, title, and action
- `NeuIcon` — icon wrapper for `@ng-icons/lucide`
- `NeuProgressBar` — linear progress bar with indeterminate mode
- `NeuRating` — star rating with half-star and readonly support
- `NeuSkeleton` — loading skeleton placeholder
- `NeuSpinner` — loading spinner with size and color variants
- `NeuSplitButton` — button with attached dropdown action menu
- `NeuStatsCard` — KPI card with trend indicator and sparkline
- `NeuTimeline` — vertical timeline with custom icons and connectors

**Feedback**

- `NeuToast` / `NeuToastService` — toast notification system with queue management
- `NeuTooltip` / `NeuTooltipDirective` — tooltip overlay with position variants

#### Infrastructure

- `provideNeuralUI()` — single setup function for `app.config.ts`
- `NeuUrlStateService` — URL query param state synchronization utility
- CSS custom properties theming system (colors, spacing, radius, typography)
- Full ARIA attributes and keyboard navigation across all interactive components
- 534 unit tests with ~91% line coverage (Vitest)
- Angular 19–22 compatibility

---

<!-- next release -->
<!-- ## [Unreleased] -->
