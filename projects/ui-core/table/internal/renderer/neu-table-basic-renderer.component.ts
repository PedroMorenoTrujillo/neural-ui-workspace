import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  PLATFORM_ID,
  signal,
  viewChild,
  type InputSignal,
  type Signal,
  type TemplateRef,
} from '@angular/core';
import { isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import {
  tableRendererMessage,
  type TableRendererMessage,
} from '../semantics/neu-table-renderer-labels';
import { NeuTableAdvancedFilterBuilderComponent } from '../features/advanced-filters/neu-table-advanced-filter-builder.component';
import { NeuTableActiveEditorComponent } from '../features/editing/neu-table-active-editor.component';
import {
  type TableFilterControls,
  type TableColumnControls,
} from '../features/query-controls/neu-table-query-controls.component';
import { NeuTableQueryHostComponent, type TableSelectionControls } from '../features/query-controls/neu-table-query-host.component';
import { neuTableEditValueSignal, type NeuTableEditSession } from '../editing/neu-table-editing';
import {
  projectNeuTableGrouping,
  proposeNeuTableGroupToggle,
  type NeuTableGroupNode,
  type NeuTableGroupingNode,
} from '../grouping/neu-table-grouping';
import { neuTableIdentityToken, type NeuTableRenderRow } from '../identity/neu-table-row-identity';
import {
  normalizeNeuTableResize,
  projectNeuTableLayout,
  proposeNeuTableMove,
  proposeNeuTablePin,
  proposeNeuTableReorder,
  proposeNeuTableResize,
  proposeNeuTableVisibility,
  type NeuTableColumnPin,
} from '../layout/neu-table-layout';
import {
  isNeuTableRowDisabled,
  type NeuTableSelectionIntent,
  type NeuTableSelectionProjection,
} from '../selection/neu-table-selection';
import {
  createNeuTablePaginationPresentation,
  findNeuTableFilterCondition,
  isNeuTableFilterRule,
  neuTableFilterValueFromText,
  nextNeuTableSortDirection,
  proposeNeuTableFilters,
  proposeNeuTablePage,
  proposeNeuTablePageSize,
  proposeNeuTableSearch,
  proposeNeuTableSort,
  removeNeuTableFilterField,
  setNeuTableFilterCondition,
  type NeuTableFilterRule,
  type NeuTablePaginationPresentation,
} from '../query-ui/neu-table-query-transitions';
import {
  presentNeuTableBasicValue,
  readNeuTableColumnValue,
  resolveNeuTableColumnWidth,
} from '../semantics/neu-table-basic-projections';
import {
  neuTableOffsetForIndex,
  normalizeNeuTableItemSize,
  type NeuTableViewportGeometry,
} from '../virtualization/neu-table-virtualization';
import type {
  NeuTableAppearance,
  NeuTableCellContext,
  NeuTableColumn,
  NeuTableColumnOptions,
  NeuTableInteractionOptions,
  NeuTableDataMode,
  NeuTableDetailContext,
  NeuTableEditChange,
  NeuTableEditingOptions,
  NeuTableEditorContext,
  NeuTableEditState,
  NeuTableExpandedKeysChange,
  NeuTableExpansionOptions,
  NeuTableFilterOptions,
  NeuTableFilterContext,
  NeuTablePaginatorContext,
  NeuTableGroupContext,
  NeuTableGroupingChange,
  NeuTableGroupingOptions,
  NeuTableGroupingState,
  NeuTableHeaderContext,
  NeuTableKey,
  NeuTableLabels,
  NeuTableLayoutState,
  NeuTableLayoutChange,
  NeuTableMetadata,
  NeuTablePaginationOptions,
  NeuTableQuery,
  NeuTableRangeChange,
  NeuTableRowAction,
  NeuTableRowMove,
  NeuTableRowOptions,
  NeuTableSelectionOptions,
  NeuSortDirection,
  NeuSortEntry,
  NeuTableSortOptions,
  NeuTableStateTemplateContext,
  NeuTableVirtualizationOptions,
} from '../../public/neu-table.types';

@Component({
  selector: 'neu-table-basic-renderer',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    NeuTableAdvancedFilterBuilderComponent,
    NeuTableActiveEditorComponent,
    NeuTableQueryHostComponent,
  ],
  templateUrl: './neu-table-basic-renderer.component.html',
  styleUrl: './neu-table-basic-renderer.component.scss',
  host: {
    '[attr.data-neu-table-renderer]': '"basic"',
  },
})
export class NeuTableBasicRendererComponent<
  T extends object,
  K extends NeuTableKey,
  F extends string,
> {
  readonly #injector = inject(Injector);
  readonly #destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly #platformId = inject(PLATFORM_ID);
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  readonly rows: InputSignal<readonly NeuTableRenderRow<T, K>[]> = input.required();
  readonly filterValueSample = input<(field: F) => unknown>(() => undefined);
  readonly groupingDomainRows: InputSignal<readonly NeuTableRenderRow<T, K>[]> = input.required();
  readonly columns: InputSignal<readonly NeuTableColumn<T, F>[]> = input.required();
  readonly allColumns: InputSignal<readonly NeuTableColumn<T, F>[]> = input.required();
  readonly metadata: InputSignal<NeuTableMetadata> = input.required();
  readonly layout: InputSignal<NeuTableLayoutState> = input.required();
  readonly rowOptions: InputSignal<NeuTableRowOptions<T, K>> = input.required();
  readonly selectionOptions: InputSignal<NeuTableSelectionOptions<T>> = input.required();
  readonly selectionProjection: InputSignal<NeuTableSelectionProjection<K>> = input.required();
  readonly sort: InputSignal<readonly NeuSortEntry<F>[]> = input.required();
  readonly query: InputSignal<NeuTableQuery<F>> = input.required();
  readonly dataMode: InputSignal<NeuTableDataMode> = input.required();
  readonly sortOptions: InputSignal<NeuTableSortOptions> = input.required();
  readonly filterOptions: InputSignal<NeuTableFilterOptions<T, F>> = input.required();
  readonly paginationOptions: InputSignal<NeuTablePaginationOptions> = input.required();
  readonly virtualizationOptions: InputSignal<NeuTableVirtualizationOptions> = input.required();
  readonly editingOptions: InputSignal<NeuTableEditingOptions<T, K, F>> = input.required();
  readonly expansionOptions: InputSignal<NeuTableExpansionOptions<T>> = input.required();
  readonly expandedKeys: InputSignal<readonly K[]> = input.required();
  readonly grouping: InputSignal<NeuTableGroupingState<F> | null> = input.required();
  readonly groupingOptions: InputSignal<NeuTableGroupingOptions<T, F>> = input.required();
  readonly activeEditSession: InputSignal<NeuTableEditSession<T, K, F> | null> = input.required();
  readonly logicalRowCount: InputSignal<number | null> = input.required();
  readonly spacerBefore: InputSignal<number> = input.required();
  readonly spacerAfter: InputSignal<number> = input.required();
  readonly matchedNormalCount: InputSignal<number> = input.required();
  readonly visibleNormalCount: InputSignal<number> = input.required();
  readonly appearance: InputSignal<NeuTableAppearance> = input.required();
  readonly labels: InputSignal<NeuTableLabels> = input.required();
  readonly captionTemplate: InputSignal<TemplateRef<never> | undefined> = input();
  readonly columnOptions = input<NeuTableColumnOptions>({});
  readonly interactionOptions = input<NeuTableInteractionOptions>({
    navigation: 'native',
    wrapFocus: false,
    announceChanges: false,
  });
  readonly #focusedRowKey = signal<K | null>(null);
  readonly #focusedColumnId = signal<string | null>(null);
  protected readonly announcement = computed(() =>
    this.text('stateAnnouncement', {
      count: this.matchedNormalCount(),
      page: this.pagination().humanPage,
      selected: this.rows().filter((row) => this.rowSelected(row)).length,
      sort:
        this.sort()
          .map(
            (entry) =>
              `${entry.field} ${this.text(entry.direction === 'asc' ? 'ascending' : 'descending')}`,
          )
          .join(', ') || this.text('none'),
    }),
  );
  protected readonly navigationTabIndex = (
    row: NeuTableRenderRow<T, K>,
    columnId?: string,
    node?: NeuTableGroupingNode<T, NeuTableRenderRow<T, K>>,
  ): number => {
    const visibleRows = this.#navigationRows();
    const key = visibleRows.some((item) => item.key === this.#focusedRowKey())
      ? this.#focusedRowKey()
      : visibleRows[0]?.key;
    const columns = node
      ? this.columns().filter((column) => this.groupingCellVisible(node, column))
      : this.columns();
    const column = columns.some((item) => item.id === this.#focusedColumnId())
      ? this.#focusedColumnId()
      : columns[0]?.id;
    return row.key === key && (columnId === undefined || columnId === column) ? 0 : -1;
  };
  protected readonly rememberFocus = (row: NeuTableRenderRow<T, K>, columnId?: string) => {
    this.#focusedRowKey.set(row.key);
    this.#focusedColumnId.set(columnId ?? null);
  };
  protected readonly navigate = (event: KeyboardEvent): void => {
    const mode = this.interactionOptions().navigation;
    if (mode === 'native' || event.target !== event.currentTarget || event.altKey || event.metaKey)
      return;
    const current = event.currentTarget as HTMLElement;
    const table = current.closest('table');
    if (table === null) return;
    const rows = [...table.querySelectorAll<HTMLElement>('tbody tr[data-row-key]')].filter(
      (row) => row.closest('table') === table,
    );
    const row = current.closest<HTMLElement>('tr[data-row-key]');
    if (row === null) return;
    const cells = (item: HTMLElement) => [
      ...item.querySelectorAll<HTMLElement>(':scope > td[data-column-id]'),
    ];
    let rowIndex = rows.indexOf(row);
    let columnIndex = mode === 'cells' ? cells(row).indexOf(current) : 0;
    const rtl = getComputedStyle(table).direction === 'rtl';
    switch (event.key) {
      case 'ArrowDown':
        rowIndex++;
        break;
      case 'ArrowUp':
        rowIndex--;
        break;
      case 'ArrowRight':
        if (mode !== 'cells') return;
        columnIndex += rtl ? -1 : 1;
        break;
      case 'ArrowLeft':
        if (mode !== 'cells') return;
        columnIndex += rtl ? 1 : -1;
        break;
      case 'Home':
        if (mode === 'rows' || event.ctrlKey) rowIndex = 0;
        columnIndex = 0;
        break;
      case 'End':
        if (mode === 'rows' || event.ctrlKey) rowIndex = rows.length - 1;
        columnIndex = Infinity;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    const bounded = (value: number, length: number) =>
      !Number.isFinite(value)
        ? length - 1
        : this.interactionOptions().wrapFocus
          ? ((value % length) + length) % length
          : Math.max(0, Math.min(value, length - 1));
    const targetRow = rows[bounded(rowIndex, rows.length)];
    if (targetRow === undefined) return;
    const targetCells = cells(targetRow);
    const target =
      mode === 'rows' ? targetRow : targetCells[bounded(columnIndex, targetCells.length)];
    target?.focus();
  };
  protected readonly text = (
    key: TableRendererMessage,
    values: Readonly<Record<string, string | number>> = {},
  ) => tableRendererMessage(this.labels().messages, key, values);
  readonly filterTemplates = input<ReadonlyMap<string, TemplateRef<NeuTableFilterContext<T, F>>>>(
    new Map(),
  );
  readonly paginatorTemplate = input<TemplateRef<NeuTablePaginatorContext>>();
  readonly toolbarTemplate: InputSignal<TemplateRef<never> | undefined> = input();
  readonly summaryTemplate: InputSignal<TemplateRef<never> | undefined> = input();
  readonly emptyTemplate: InputSignal<TemplateRef<never> | undefined> = input();
  readonly loadingTemplate: InputSignal<TemplateRef<NeuTableStateTemplateContext> | undefined> =
    input();
  readonly errorTemplate: InputSignal<TemplateRef<NeuTableStateTemplateContext> | undefined> =
    input();
  readonly headerTemplates: InputSignal<
    ReadonlyMap<string, TemplateRef<NeuTableHeaderContext<T, F>>>
  > = input.required();
  readonly cellTemplates: InputSignal<ReadonlyMap<string, TemplateRef<NeuTableCellContext<T, K>>>> =
    input.required();
  readonly footerTemplates: InputSignal<
    ReadonlyMap<string, TemplateRef<NeuTableHeaderContext<T, F>>>
  > = input.required();
  readonly editorTemplates: InputSignal<
    ReadonlyMap<string, TemplateRef<NeuTableEditorContext<T, K, F>>>
  > = input.required();
  readonly rowDetailTemplate: InputSignal<TemplateRef<NeuTableDetailContext<T, K>> | undefined> =
    input();
  readonly groupHeaderTemplate: InputSignal<TemplateRef<NeuTableGroupContext<T>> | undefined> =
    input();
  readonly groupFooterTemplate: InputSignal<TemplateRef<NeuTableGroupContext<T>> | undefined> =
    input();
  readonly retry: InputSignal<() => void> = input.required();
  readonly proposeSelection: InputSignal<(intent: NeuTableSelectionIntent<T, K>) => void> =
    input.required();
  readonly proposeToggleAll: InputSignal<() => void> = input.required();
  readonly proposeLayout: InputSignal<(change: NeuTableLayoutChange | null) => void> =
    input.required();
  readonly proposeQuery: InputSignal<(query: NeuTableQuery<F> | null) => void> = input.required();
  readonly pasteCells = input<(key: K, columnId: string, event: ClipboardEvent) => void>();
  readonly proposeEdit: InputSignal<
    (next: NeuTableEditState<K>, source: NeuTableEditChange<K>['source']) => void
  > = input.required();
  readonly setEditValue: InputSignal<(columnId: string, value: unknown) => void> = input.required();
  readonly commitEdit: InputSignal<() => void> = input.required();
  readonly cancelEdit: InputSignal<(reason: 'escape' | 'consumer') => void> = input.required();
  readonly proposeExpansion: InputSignal<
    (args: {
      readonly row: T;
      readonly key: K;
      readonly source: NeuTableExpandedKeysChange<K>['source'];
    }) => void
  > = input.required();
  readonly proposeGrouping: InputSignal<(change: NeuTableGroupingChange<F> | null) => void> =
    input.required();
  readonly emitRowEvent: InputSignal<
    (event: NeuTableRowAction<T, K> | NeuTableRowMove<K>) => void
  > = input.required();
  readonly updateViewport: InputSignal<
    (geometry: NeuTableViewportGeometry, reason: NeuTableRangeChange['reason']) => void
  > = input.required();

  readonly #draggedColumnId = signal<string | null>(null);
  protected readonly draggedRow = signal<NeuTableRenderRow<T, K> | null>(null);
  protected readonly resizePreview = signal<{
    readonly columnId: string;
    readonly width: string;
  } | null>(null);
  protected readonly rowFilterDrafts = signal<
    ReadonlyMap<string, { readonly rule: NeuTableFilterRule; readonly value: string }>
  >(new Map());
  protected readonly openFilterColumnId = signal<string | null>(null);
  protected readonly filterDraftRule = signal<NeuTableFilterRule>('equals');
  protected readonly filterDraftValue = signal('');
  readonly #filterTrigger = signal<HTMLElement | null>(null);
  protected readonly builderOpen = signal(false);
  readonly #builderTrigger = signal<HTMLElement | null>(null);
  private readonly filterTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly rowFilterControls = new Map<string, HTMLInputElement | HTMLSelectElement>();
  protected readonly emptyRowspan = new Map<string, number>();

  protected readonly expansionActive = computed(
    () => !this.virtualizationOptions().enabled && this.expansionOptions().enabled,
  );
  readonly #groupingActive = computed(
    () =>
      !this.virtualizationOptions().enabled &&
      this.grouping() !== null &&
      (this.grouping()?.by.length ?? 0) > 0,
  );
  protected readonly columnCount: Signal<number> = computed(() =>
    Math.max(
      1,
      this.columns().length +
        (this.hasSelectionColumn() ? 1 : 0) +
        (this.expansionActive() ? 1 : 0) +
        (this.rowEditColumn() ? 1 : 0),
    ),
  );
  protected readonly stateContext: Signal<NeuTableStateTemplateContext> = computed(() => ({
    loading: this.metadata().loading,
    error: this.metadata().error,
    retry: this.retry(),
  }));
  protected readonly hasFooterTemplates: Signal<boolean> = computed(
    () => this.footerTemplates().size > 0 || this.summaryTemplate() !== undefined,
  );
  protected readonly hasSelectionColumn = computed(() => {
    const options = this.selectionOptions();
    return options.mode !== 'none' && options.indicator !== 'none';
  });
  protected readonly hiddenColumns = computed(
    () => projectNeuTableLayout(this.allColumns(), this.layout()).hiddenColumns,
  );
  protected readonly pagination = computed<NeuTablePaginationPresentation>(() =>
    createNeuTablePaginationPresentation({
      query: this.query(),
      total: this.dataMode() === 'client' ? this.matchedNormalCount() : this.metadata().totalItems,
      visibleNormalCount: this.visibleNormalCount(),
    }),
  );
  readonly #pageSizeOptions = computed(() => [
    ...new Set(
      this.paginationOptions()
        .pageSizeOptions.filter(
          (value) => Number.isFinite(value) && value > 0 && Number.isInteger(value),
        )
        .map((value) => Math.floor(value)),
    ),
  ]);
  protected readonly paginatorContext = computed<NeuTablePaginatorContext>(() => ({
    ...this.pagination(),
    pageSizeOptions: this.#pageSizeOptions(),
    changePage: this.changePage,
    changePageSize: this.#proposePageSize,
  }));
  protected readonly hasGlobalSearch = computed(() => this.filterOptions().globalFields.length > 0);
  protected readonly hasRowFilters = computed(() => this.filterOptions().surfaces.includes('row'));
  protected readonly hasMenuFilters = computed(() =>
    this.filterOptions().surfaces.includes('menu'),
  );
  protected readonly hasBuilder = computed(
    () =>
      this.filterOptions().surfaces.includes('builder') &&
      this.allColumns().some((column) => column.filter !== undefined),
  );
  protected readonly pinnedStartRows = computed(() =>
    this.rows().filter((row) => row.pin === 'start'),
  );
  readonly #normalRows = computed(() => this.rows().filter((row) => row.pin === null));
  protected readonly pinnedEndRows = computed(() => this.rows().filter((row) => row.pin === 'end'));
  readonly #expandedTokens = computed(
    () => new Set(this.expandedKeys().map((key) => neuTableIdentityToken(key))),
  );
  protected readonly normalPresentation = computed<
    readonly NeuTableGroupingNode<T, NeuTableRenderRow<T, K>>[]
  >(() =>
    this.#groupingActive()
      ? projectNeuTableGrouping({
          rows: this.#normalRows(),
          domainRows: this.groupingDomainRows(),
          grouping: this.grouping(),
          options: this.groupingOptions(),
          columns: this.allColumns(),
        })
      : this.#normalRows().map((row) => ({
          kind: 'row' as const,
          row,
          track: row.track,
          rowspan: this.emptyRowspan,
        })),
  );

  readonly #navigationRows = computed(() => [
    ...this.pinnedStartRows(),
    ...this.normalPresentation().flatMap((node) => (node.kind === 'row' ? [node.row] : [])),
    ...this.pinnedEndRows(),
  ]);

  constructor() {
    effect((onCleanup) => {
      const virtualization = this.virtualizationOptions();
      const viewport = this.viewport()?.nativeElement;
      this.logicalRowCount();
      if (
        !virtualization.enabled ||
        viewport === undefined ||
        !isPlatformBrowser(this.#platformId)
      ) {
        return;
      }

      const browser = viewport.ownerDocument.defaultView;
      if (browser === null) return;
      let frame: number | null = null;
      let reason: NeuTableRangeChange['reason'] = 'resize';
      const publish = () => {
        frame = null;
        this.updateViewport()(
          {
            measured: true,
            scrollTop: viewport.scrollTop,
            viewportSize: viewport.clientHeight,
          },
          reason,
        );
      };
      const schedule = (nextReason: NeuTableRangeChange['reason']) => {
        reason = nextReason;
        if (frame === null) frame = browser.requestAnimationFrame(publish);
      };
      const onScroll = () => schedule('scroll');
      viewport.addEventListener('scroll', onScroll, { passive: true });
      const ResizeObserverConstructor = browser.ResizeObserver;
      const observer =
        ResizeObserverConstructor === undefined
          ? null
          : new ResizeObserverConstructor(() => schedule('resize'));
      observer?.observe(viewport);
      schedule('resize');

      onCleanup(() => {
        viewport.removeEventListener('scroll', onScroll);
        observer?.disconnect();
        if (frame !== null) browser.cancelAnimationFrame(frame);
      });
    });

    this.#destroyRef.onDestroy(() => {
      for (const timer of this.filterTimers.values()) clearTimeout(timer);
      this.filterTimers.clear();
      this.rowFilterControls.clear();
    });
  }

  protected readonly selectionControls = (row?: NeuTableRenderRow<T, K>): TableSelectionControls => ({
    checked: row ? this.rowSelected(row) : this.selectionProjection().headerState === 'checked',
    indeterminate: !row && this.selectionProjection().headerState === 'indeterminate',
    disabled: row ? this.rowDisabled(row) : this.selectionProjection().selectableCount === 0,
    ariaLabel: row ? this.text('selectRow', { key: row.key }) : this.text('selectAll'),
    activate: (event) => row ? this.onSelectionControlClick(row, event) : this.#onHeaderToggle(event),
    enter: (event) => row ? this.onSelectionEnter(row, event) : this.#onHeaderToggle(event),
  });
  protected readonly rowIdentity = (row: NeuTableRenderRow<T, K>) => neuTableIdentityToken(row.key);
  protected readonly virtualRowSize = (row: NeuTableRenderRow<T, K>): number | null => {
    const virtualization = this.virtualizationOptions();
    return virtualization.enabled && row.pin === null
      ? normalizeNeuTableItemSize(virtualization.itemSize)
      : null;
  };

  scrollToVirtualIndex(index: number, itemSize: number): Promise<void> {
    if (!this.#scrollViewport(index, itemSize)) return Promise.resolve();
    return new Promise((resolve) => afterNextRender(resolve, { injector: this.#injector }));
  }

  focusVirtualCell(
    keyToken: string,
    columnId: string,
    index: number | null,
    itemSize: number | null,
  ): boolean {
    const focus = () => {
      const row = [
        ...this.host.nativeElement.querySelectorAll<HTMLElement>('tr[data-row-token]'),
      ].find((candidate) => candidate.dataset['rowToken'] === keyToken);
      const cell = [...(row?.querySelectorAll<HTMLElement>('td[data-column-id]') ?? [])].find(
        (candidate) => candidate.dataset['columnId'] === columnId,
      );
      cell?.focus();
      return cell !== undefined;
    };
    if (focus()) return true;
    if (index === null || itemSize === null) return false;
    if (!this.#scrollViewport(index, normalizeNeuTableItemSize(itemSize))) return false;
    afterNextRender(focus, { injector: this.#injector });
    return true;
  }

  #scrollViewport(index: number, itemSize: number): boolean {
    const viewport = this.viewport()?.nativeElement;
    const offset = neuTableOffsetForIndex(index, itemSize);
    if (viewport === undefined || offset === null) return false;
    viewport.scrollTop = offset;
    this.updateViewport()(
      { measured: true, scrollTop: offset, viewportSize: viewport.clientHeight },
      'programmatic',
    );
    return true;
  }

  protected readonly headerTemplate = (columnId: string) => this.headerTemplates().get(columnId);
  protected readonly filterTemplate = (columnId: string) => this.filterTemplates().get(columnId);
  protected readonly filterContext = (
    column: NeuTableColumn<T, F>,
  ): NeuTableFilterContext<T, F> => ({
    column,
    sort: this.sort(),
    value: this.appliedFilter(column)?.value,
    rule: this.filterRule(column),
    apply: (value, rule = this.filterRule(column)) => {
      if (column.filter === undefined || !this.filterRules(column).includes(rule)) return;
      this.#proposeFilters(this.#withFilter(column.filter.field, rule, value));
      this.#closeFilterMenu();
    },
    clear: () => this.clearFilter(column),
  });
  protected readonly cellTemplate = (columnId: string) => this.cellTemplates().get(columnId);
  protected readonly footerTemplate = (columnId: string) => this.footerTemplates().get(columnId);
  protected readonly headerContext = (
    column: NeuTableColumn<T, F>,
  ): NeuTableHeaderContext<T, F> => ({ column, sort: this.sort() });
  #sortDirection(column: NeuTableColumn<T, F>): NeuSortDirection | undefined {
    const field = column.sort?.field ?? column.field;
    return this.sort().find((candidate) => candidate.field === field)?.direction;
  }
  #sortLabel(direction: NeuSortDirection | null | undefined): 'ascending' | 'descending' | null {
    if (direction === 'asc') return 'ascending';
    return direction === 'desc' ? 'descending' : null;
  }
  protected readonly ariaSort = (column: NeuTableColumn<T, F>) =>
    this.#sortLabel(this.#sortDirection(column));
  protected readonly sortIconPath = (column: NeuTableColumn<T, F>) => {
    const direction = this.ariaSort(column);
    return direction === 'ascending'
      ? 'M12 19V5m-5 5 5-5 5 5'
      : direction === 'descending'
        ? 'M12 5v14m-5-5 5 5 5-5'
        : 'M8 19V5m-4 4 4-4 4 4m4-4v14m-4-4 4 4 4-4';
  };
  protected readonly sortPriority = (column: NeuTableColumn<T, F>) => {
    if (column.sort === undefined) return null;
    const index = this.sort().findIndex((entry) => entry.field === column.sort?.field);
    return index < 0 ? null : index + 1;
  };
  protected readonly sortActionLabel = (column: NeuTableColumn<T, F>) => {
    if (column.sort === undefined) return '';
    const current = this.#sortDirection(column);
    const next = nextNeuTableSortDirection(current, this.sortOptions());
    return this.text('sortAction', {
      column: column.header,
      current: this.text(this.#sortLabel(current) ?? 'none'),
      next: this.text(this.#sortLabel(next) ?? 'none'),
    });
  };
  protected readonly sortColumn = (column: NeuTableColumn<T, F>, event: MouseEvent) => {
    if (column.sort === undefined) return;
    this.proposeQuery()(
      proposeNeuTableSort({
        query: this.query(),
        field: column.sort.field,
        sortOptions: this.sortOptions(),
        additive: event.shiftKey || event.metaKey || event.ctrlKey,
      }),
    );
  };
  protected readonly proposeSearch = (search: string) => {
    this.proposeQuery()(
      proposeNeuTableSearch({
        query: this.query(),
        search,
        sortOptions: this.sortOptions(),
      }),
    );
  };
  protected readonly filterRules = (
    column: NeuTableColumn<T, F>,
  ): readonly NeuTableFilterRule[] => {
    const rules = column.filter?.rules.filter(isNeuTableFilterRule) ?? [];
    return rules.length === 0 ? ['equals'] : rules;
  };
  protected readonly appliedFilter = (column: NeuTableColumn<T, F>) =>
    column.filter === undefined
      ? null
      : findNeuTableFilterCondition(this.query().filters, column.filter.field);
  protected readonly filterValueText = (value: unknown): string => {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
    if (Array.isArray(value)) {
      return value.map(presentNeuTableBasicValue).filter((entry) => entry !== null).join(', ');
    }
    return String(presentNeuTableBasicValue(value) ?? '');
  };
  protected readonly filterRule = (column: NeuTableColumn<T, F>) => {
    const draft = this.rowFilterDrafts().get(column.id);
    if (draft !== undefined && this.filterRules(column).includes(draft.rule)) return draft.rule;
    const applied = this.appliedFilter(column)?.rule;
    if (applied !== undefined && isNeuTableFilterRule(applied)) return applied;
    const preferred = column.filter?.defaultRule;
    return preferred !== undefined && isNeuTableFilterRule(preferred)
      ? preferred
      : this.filterRules(column)[0]!;
  };
  protected readonly filterValue = (column: NeuTableColumn<T, F>) =>
    this.rowFilterDrafts().get(column.id)?.value ??
    this.filterValueText(this.appliedFilter(column)?.value);
  #withFilter(field: F, rule: NeuTableFilterRule, value: unknown): NeuTableQuery<F>['filters'] {
    return setNeuTableFilterCondition(this.query().filters, { kind: 'condition', field, rule, value });
  }
  #proposeFilters(filters: NeuTableQuery<F>['filters']): void {
    this.proposeQuery()(proposeNeuTableFilters({
      query: this.query(),
      filters,
      sortOptions: this.sortOptions(),
      filterOptions: this.filterOptions(),
    }));
  }
  readonly #filterNeedsValue = (rule: NeuTableFilterRule) =>
    !['isNull', 'isNotNull', 'isEmpty', 'isNotEmpty'].includes(rule);
  protected readonly queryFilterControls = (
    column: NeuTableColumn<T, F>,
    menu: boolean,
  ): TableFilterControls => {
    const rule = menu ? this.filterDraftRule() : this.filterRule(column);
    return {
      column: column.header,
      menu,
      rule,
      rules: this.filterRules(column),
      value: menu ? this.filterDraftValue() : this.filterValue(column),
      needsValue: this.#filterNeedsValue(rule),
      explicit: this.filterOptions().commit === 'explicit',
      canClear: this.appliedFilter(column) !== null,
      setRule: (event) => (menu ? this.setMenuRule(event) : this.#setRowFilterRule(column, event)),
      setValue: (event) =>
        menu ? this.#setMenuValue(event) : this.#setRowFilterValue(column, event),
      apply: (event) => (menu ? this.applyFilterMenu(event) : this.commitRowFilter(column, event)),
      clear: () => this.clearFilter(column),
      cancel: () => this.#closeFilterMenu(),
    };
  };
  protected readonly queryColumnControls = (column: NeuTableColumn<T, F>): TableColumnControls => ({
    id: column.id,
    name: column.header,
    options: this.columnOptions(),
    filter: this.hasMenuFilters() && column.filter !== undefined,
    open: this.openFilterColumnId() === column.id,
    filtered: this.appliedFilter(column) !== null,
    menu: this.openFilterColumnId() === column.id ? {
      filter: this.queryFilterControls(column, true),
      template: this.filterTemplate(column.id) ?? null,
      context: this.filterContext(column),
    } : undefined,
    resize: this.columnOptions().resizable ? {
      preview: (value) => {
        const width = normalizeNeuTableResize(column, value);
        if (width !== null) this.resizePreview.set({ columnId: column.id, width });
      },
      finish: (commit) => {
        const preview = this.resizePreview();
        if (preview?.columnId !== column.id) return;
        this.resizePreview.set(null);
        if (commit) this.#applyResize(column, Number.parseFloat(preview.width));
      },
      apply: (width) => this.#applyResize(column, width),
    } : undefined,
    action: (action, event) => {
      switch (action) {
        case 'filter':
          this.openFilterMenu(column, event as MouseEvent);
          break;
        case 'left':
          this.#moveColumn(column.id, -1, event as MouseEvent);
          break;
        case 'right':
          this.#moveColumn(column.id, 1, event as MouseEvent);
          break;
        case 'pin':
          this.#cycleColumnPin(column);
          break;
        case 'hide':
          this.#hideColumn(column.id);
          break;
      }
    },
  });
  readonly #setRowFilterRule = (column: NeuTableColumn<T, F>, event: Event) => {
    const rule = (event.currentTarget as HTMLSelectElement).value;
    if (!isNeuTableFilterRule(rule) || !this.filterRules(column).includes(rule)) return;
    this.#setRowFilterDraft(column, rule, this.filterValue(column));
    this.rowFilterControls.set(column.id, event.currentTarget as HTMLSelectElement);
    this.#scheduleRowFilter(column);
  };
  readonly #setRowFilterValue = (column: NeuTableColumn<T, F>, event: Event) => {
    this.#setRowFilterDraft(
      column,
      this.filterRule(column),
      (event.currentTarget as HTMLInputElement).value,
    );
    this.rowFilterControls.set(column.id, event.currentTarget as HTMLInputElement);
    this.#scheduleRowFilter(column);
  };
  #setRowFilterDraft(
    column: NeuTableColumn<T, F>,
    rule: NeuTableFilterRule,
    value: string,
  ): void {
    const next = new Map(this.rowFilterDrafts());
    next.set(column.id, { rule, value });
    this.rowFilterDrafts.set(next);
  }
  #scheduleRowFilter(column: NeuTableColumn<T, F>): void {
    this.#cancelRowFilterTimer(column.id);
    if (this.filterOptions().commit !== 'immediate') return;
    this.filterTimers.set(
      column.id,
      setTimeout(
        () => {
          this.filterTimers.delete(column.id);
          this.commitRowFilter(column);
        },
        Math.max(0, this.filterOptions().debounceMs),
      ),
    );
  }
  #cancelRowFilterTimer(id: string): void {
    clearTimeout(this.filterTimers.get(id));
    this.filterTimers.delete(id);
  }
  #clearRowFilterDraft(id: string): void {
    const drafts = new Map(this.rowFilterDrafts());
    drafts.delete(id);
    this.rowFilterDrafts.set(drafts);
  }
  protected readonly commitRowFilter = (column: NeuTableColumn<T, F>, event?: Event) => {
    event?.preventDefault();
    this.#cancelRowFilterTimer(column.id);
    if (column.filter === undefined) return;
    const rule = this.filterRule(column);
    const field = column.filter.field;
    const value = neuTableFilterValueFromText(rule, this.filterValue(column), this.filterValueSample()(field));
    const filters = this.#withFilter(field, rule, value);
    this.#clearRowFilterDraft(column.id);
    const control = this.rowFilterControls.get(column.id);
    this.rowFilterControls.delete(column.id);
    if (control instanceof HTMLSelectElement) control.value = this.filterRule(column);
    if (control instanceof HTMLInputElement) control.value = this.filterValue(column);
    this.#proposeFilters(filters);
  };
  protected readonly clearFilter = (column: NeuTableColumn<T, F>) => {
    if (column.filter === undefined) return;
    this.#cancelRowFilterTimer(column.id);
    this.rowFilterControls.delete(column.id);
    this.#clearRowFilterDraft(column.id);
    this.#proposeFilters(removeNeuTableFilterField(this.query().filters, column.filter.field));
    this.#closeFilterMenu();
  };
  protected readonly openFilterMenu = (column: NeuTableColumn<T, F>, event: MouseEvent) => {
    if (column.filter === undefined) return;
    this.#filterTrigger.set(event.currentTarget as HTMLElement);
    this.filterDraftRule.set(this.filterRule(column));
    this.filterDraftValue.set(this.filterValue(column));
    this.openFilterColumnId.set(column.id);
  };
  readonly #menuColumn = () =>
    this.allColumns().find((column) => column.id === this.openFilterColumnId()) ?? null;
  protected readonly setMenuRule = (event: Event) => {
    const rule = (event.currentTarget as HTMLSelectElement).value;
    const column = this.#menuColumn();
    if (column !== null && isNeuTableFilterRule(rule) && this.filterRules(column).includes(rule)) {
      this.filterDraftRule.set(rule);
    }
  };
  readonly #setMenuValue = (event: Event) =>
    this.filterDraftValue.set((event.currentTarget as HTMLInputElement).value);
  protected readonly applyFilterMenu = (event?: Event) => {
    event?.preventDefault();
    const column = this.#menuColumn();
    if (column?.filter === undefined) return;
    const rule = this.filterDraftRule();
    if (!this.filterRules(column).includes(rule)) return;
    const field = column.filter.field;
    const value = neuTableFilterValueFromText(rule, this.filterDraftValue(), this.filterValueSample()(field));
    this.#proposeFilters(this.#withFilter(field, rule, value));
    this.#closeFilterMenu();
  };
  readonly #closeFilterMenu = () => {
    if (this.openFilterColumnId() === null) return;
    const trigger = this.#filterTrigger();
    this.openFilterColumnId.set(null);
    this.#filterTrigger.set(null);
    afterNextRender(() => trigger?.focus({ preventScroll: true }), { injector: this.#injector });
  };
  protected readonly openBuilder = (event: MouseEvent) => {
    this.#builderTrigger.set(event.currentTarget as HTMLElement);
    this.builderOpen.set(true);
  };
  protected readonly closeBuilder = () => {
    const trigger = this.#builderTrigger();
    this.builderOpen.set(false);
    this.#builderTrigger.set(null);
    afterNextRender(() => trigger?.focus(), { injector: this.#injector });
  };
  protected readonly applyAdvancedFilters = (filters: NonNullable<NeuTableQuery<F>['filters']>) =>
    this.#proposeFilters(filters);
  protected readonly changePage = (page: number) => {
    if (!Number.isFinite(page)) return;
    const count = this.pagination().pageCount;
    const boundedPage = Math.max(
      0,
      Math.min(Math.floor(page), count === null ? Infinity : Math.max(0, count - 1)),
    );
    this.proposeQuery()(
      proposeNeuTablePage({
        query: this.query(),
        page: boundedPage,
        sortOptions: this.sortOptions(),
      }),
    );
  };
  readonly #proposePageSize = (pageSize: number) =>
    this.proposeQuery()(
      proposeNeuTablePageSize({
        query: this.query(),
        pageSize,
        sortOptions: this.sortOptions(),
        allowedPageSizes: this.paginationOptions().pageSizeOptions,
      }),
    );
  protected readonly paginationReport = () => {
    const state = this.pagination();
    if (this.paginationOptions().report === 'summary') {
      return state.total === null
        ? `${this.text('page')} ${state.humanPage}`
        : `${this.text('page')} ${state.humanPage} ${this.text('of')} ${Math.max(1, state.pageCount ?? 1)}`;
    }
    if (this.paginationOptions().report === 'range') {
      return state.total === null
        ? `${state.rangeStart}–${state.rangeEnd}`
        : `${state.rangeStart}–${state.rangeEnd} ${this.text('of')} ${state.total}`;
    }
    return '';
  };
  protected readonly cellContext = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
  ): NeuTableCellContext<T, K> => ({
    $implicit: renderRow.row,
    row: renderRow.row,
    key: renderRow.key,
    index: renderRow.index,
    selected: this.selectionProjection().isSelected(renderRow.key),
    expanded: this.rowExpanded(renderRow),
    disabled: this.rowDisabled(renderRow),
    columnId: column.id,
    value: readNeuTableColumnValue(renderRow.row, column),
  });
  protected readonly rowExpanded = (renderRow: NeuTableRenderRow<T, K>) =>
    this.expansionActive() && this.#expandedTokens().has(neuTableIdentityToken(renderRow.key));
  protected readonly rowExpandable = (renderRow: NeuTableRenderRow<T, K>) =>
    this.expansionActive() && this.expansionOptions().isExpandable?.(renderRow.row) !== false;
  protected readonly detailId = (renderRow: NeuTableRenderRow<T, K>) =>
    `neu-table-detail-${neuTableIdentityToken(renderRow.key).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  protected readonly detailContext = (
    renderRow: NeuTableRenderRow<T, K>,
  ): NeuTableDetailContext<T, K> => ({
    $implicit: renderRow.row,
    row: renderRow.row,
    key: renderRow.key,
    index: renderRow.index,
    selected: this.rowSelected(renderRow),
    expanded: this.rowExpanded(renderRow),
    disabled: this.rowDisabled(renderRow),
  });
  protected readonly toggleExpansion = (
    renderRow: NeuTableRenderRow<T, K>,
    source: NeuTableExpandedKeysChange<K>['source'],
    event?: Event,
  ) => {
    event?.preventDefault();
    event?.stopPropagation();
    if (!this.rowExpandable(renderRow)) return;
    this.proposeExpansion()({ row: renderRow.row, key: renderRow.key, source });
  };
  readonly #toggleGroup = (id: string, event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    this.proposeGrouping()(proposeNeuTableGroupToggle(this.grouping(), id));
  };
  protected readonly queryExpansionToggle = (row: NeuTableRenderRow<T, K>) => {
    const expanded = this.rowExpanded(row);
    return {
      expanded,
      label: this.text(expanded ? 'collapseRow' : 'expandRow', { key: row.key }),
      controls: expanded ? this.detailId(row) : null,
      activate: (event: Event) => this.toggleExpansion(row, 'toggle', event),
    };
  };
  protected readonly queryGroupToggle = (node: NeuTableGroupNode<T>) => {
    const label = this.groupLabel(node.context);
    const template = this.groupHeaderTemplate();
    return {
      expanded: node.context.expanded,
      // Let the button derive its accessible name from the projected header.
      label: template ? '' : label,
      template,
      context: node.context,
      content: label,
      activate: (event: Event) => this.#toggleGroup(node.id, event),
    };
  };
  protected readonly groupLabel = (context: NeuTableGroupContext<T>) =>
    `Group ${context.value == null ? '' : String(context.value)}`.trim();
  protected readonly groupAggregateLabel = (node: NeuTableGroupNode<T>) =>
    node.aggregates
      .map((aggregate) =>
        aggregate.error === null
          ? `${aggregate.field}: ${aggregate.value == null ? '' : String(aggregate.value)}`
          : `${aggregate.field}: unavailable`,
      )
      .join(', ');
  protected readonly groupingCellVisible = (
    node: NeuTableGroupingNode<T, NeuTableRenderRow<T, K>>,
    column: NeuTableColumn<T, F>,
  ) =>
    node.kind !== 'row' ||
    this.groupingOptions().mode !== 'rowspan' ||
    column.field === undefined ||
    !this.grouping()?.by.includes(column.field) ||
    node.rowspan.has(String(column.field));
  protected readonly groupingRowspan = (
    node: NeuTableGroupingNode<T, NeuTableRenderRow<T, K>>,
    column: NeuTableColumn<T, F>,
  ) =>
    node.kind === 'row' && column.field !== undefined
      ? (node.rowspan.get(String(column.field)) ?? null)
      : null;
  protected readonly isCellEditing = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
  ) => {
    const session = this.activeEditSession();
    if (
      session === null ||
      session.keyToken !== neuTableIdentityToken(renderRow.key) ||
      !session.draft().has(column.id)
    ) {
      return false;
    }
    return session.state.kind === 'row' || session.state.columnId === column.id;
  };
  protected readonly editorTemplate = (columnId: string) => this.editorTemplates().get(columnId);
  protected readonly editorContext = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
  ): NeuTableEditorContext<T, K, F> | null => {
    const session = this.activeEditSession();
    if (session === null) return null;
    return {
      ...this.cellContext(renderRow, column),
      valueSignal: neuTableEditValueSignal(session, column.id),
      errors: computed(() =>
        session
          .errors()
          .filter((error) => error.columnId === undefined || error.columnId === column.id),
      ),
      setValue: (value) => this.setEditValue()(column.id, value),
      commit: () => this.commitEdit()(),
      cancel: () => this.cancelEdit()('consumer'),
    };
  };
  protected readonly editorId = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
  ) =>
    `neu-table-editor-${this.rowIdentity(renderRow).replace(/[^a-zA-Z0-9_-]/g, '_')}-${column.id}`;
  protected readonly editCommitOnBlur = () => {
    const options = this.editingOptions();
    return options.mode === 'none' ? false : options.commitOnBlur;
  };
  protected readonly rowEditColumn = computed(() =>
    this.editingOptions().mode === 'row'
      ? this.columns().find((column) => column.edit !== undefined)
      : undefined,
  );
  protected readonly isRowEditing = (row: NeuTableRenderRow<T, K>) => {
    const session = this.activeEditSession();
    return session?.state.kind === 'row' && session.keyToken === neuTableIdentityToken(row.key);
  };
  protected readonly startRowEditAction = (row: NeuTableRenderRow<T, K>, column: NeuTableColumn<T, F>) =>
    (event: Event) => this.startEdit(row, column, 'pointer', event);
  protected readonly cancelRowEditAction = () => this.cancelEdit()('consumer');
  protected readonly startEdit = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
    source: 'pointer' | 'keyboard',
    event: Event,
  ) => {
    const options = this.editingOptions();
    if (options.mode === 'none' || column.edit === undefined || this.rowDisabled(renderRow) ||
        this.isCellEditing(renderRow, column)) return;
    event.preventDefault();
    event.stopPropagation();
    this.proposeEdit()(
      options.mode === 'cell'
        ? { kind: 'cell', key: renderRow.key, columnId: column.id }
        : { kind: 'row', key: renderRow.key },
      source,
    );
    afterNextRender(
      () => {
        const target = this.host.nativeElement.querySelector<HTMLElement>(`#${this.editorId(renderRow, column)}`)
          ?? this.host.nativeElement.querySelector<HTMLElement>('.neu-table2__editor input');
        target?.focus();
      },
      { injector: this.#injector },
    );
  };
  protected readonly onCellClick = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
    event: MouseEvent,
  ) => {
    const options = this.editingOptions();
    if (options.mode !== 'none' && options.activation === 'click' && !this.#isInteractiveEvent(event)) {
      this.startEdit(renderRow, column, 'pointer', event);
    }
  };
  protected readonly onCellDoubleClick = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
    event: MouseEvent,
  ) => {
    const options = this.editingOptions();
    if (options.mode !== 'none' && options.activation === 'double-click' && !this.#isInteractiveEvent(event)) {
      this.startEdit(renderRow, column, 'pointer', event);
    }
  };
  protected readonly onCellKeydown = (
    renderRow: NeuTableRenderRow<T, K>,
    column: NeuTableColumn<T, F>,
    event: KeyboardEvent,
  ) => {
    if (event.target !== event.currentTarget) return;
    this.navigate(event);
    const options = this.editingOptions();
    if (
      options.mode !== 'none' &&
      ((options.activation === 'enter' && event.key === 'Enter') ||
        (options.activation === 'f2' && event.key === 'F2'))
    ) {
      this.startEdit(renderRow, column, 'keyboard', event);
    }
  };
  protected readonly basicValue = (row: T, column: NeuTableColumn<T, F>) =>
    presentNeuTableBasicValue(readNeuTableColumnValue(row, column));
  protected readonly columnWidth = (column: NeuTableColumn<T, F>) => {
    const preview = this.resizePreview();
    return preview?.columnId === column.id
      ? preview.width
      : resolveNeuTableColumnWidth(column, this.layout());
  };
  protected readonly columnPin = (column: NeuTableColumn<T, F>): NeuTableColumnPin =>
    projectNeuTableLayout(this.allColumns(), this.layout()).pinById.get(column.id) ?? null;
  protected readonly columnPinOffset = (column: NeuTableColumn<T, F>, edge: 'start' | 'end') => {
    const columns = this.columns();
    const index = columns.findIndex((candidate) => candidate.id === column.id);
    const siblings = edge === 'start' ? columns.slice(0, index) : columns.slice(index + 1);
    const widths = siblings
      .filter((candidate) => this.columnPin(candidate) === edge)
      .map((candidate) => this.columnWidth(candidate) ?? candidate.minWidth ?? '0px');
    return widths.length === 0 ? '0px' : `calc(${widths.join(' + ')})`;
  };
  protected readonly rowDisabled = (renderRow: NeuTableRenderRow<T, K>) =>
    isNeuTableRowDisabled(renderRow.row, this.selectionOptions(), this.rowOptions());
  protected readonly rowSelected = (renderRow: NeuTableRenderRow<T, K>) =>
    this.selectionProjection().isSelected(renderRow.key);
  protected readonly selectionIndicator = () => {
    const options = this.selectionOptions();
    return options.mode === 'none' ? 'none' : options.indicator;
  };
  protected readonly selectRow = (
    renderRow: NeuTableRenderRow<T, K>,
    source: NeuTableSelectionIntent<T, K>['source'],
    event: MouseEvent | KeyboardEvent,
  ) =>
    this.proposeSelection()({
      row: renderRow.row,
      key: renderRow.key,
      source,
      shiftKey: event.shiftKey,
      platformModifier: event.metaKey || event.ctrlKey,
    });
  readonly #isInteractiveEvent = (event: MouseEvent) =>
    event.composedPath().some((target) => {
      const matches = (target as { matches?: (selectors: string) => boolean }).matches;
      return (
        typeof matches === 'function' &&
        matches.call(
          target,
          'a,button,input,select,textarea,[contenteditable="true"],[data-neu-selection-stop]',
        )
      );
    });
  protected readonly onRowClick = (renderRow: NeuTableRenderRow<T, K>, event: MouseEvent) => {
    this.emitRowAction(renderRow, 'activate', event);
    if (
      this.expansionActive() &&
      this.expansionOptions().toggleOnRowClick &&
      !this.#isInteractiveEvent(event)
    ) {
      this.toggleExpansion(renderRow, 'toggle');
    }
    const options = this.selectionOptions();
    if (options.mode === 'none' || !options.selectOnRowClick || this.#isInteractiveEvent(event)) {
      return;
    }
    this.selectRow(renderRow, 'row', event);
  };
  protected readonly emitRowAction = (
    renderRow: NeuTableRenderRow<T, K>,
    action: NeuTableRowAction<T, K>['action'],
    event: MouseEvent,
  ) => {
    if (this.#isInteractiveEvent(event) || this.rowDisabled(renderRow)) return;
    if (action === 'context-menu') event.preventDefault();
    this.emitRowEvent()({
      row: renderRow.row,
      key: renderRow.key,
      index: renderRow.index,
      action,
    });
  };
  protected readonly onRowDragStart = (renderRow: NeuTableRenderRow<T, K>) => {
    if (this.rowOptions().reorderable) this.draggedRow.set(renderRow);
  };
  protected readonly onRowDrop = (target: NeuTableRenderRow<T, K>, event: DragEvent) => {
    event.preventDefault();
    const source = this.draggedRow();
    this.draggedRow.set(null);
    if (source === null || source.key === target.key || !this.rowOptions().reorderable) return;
    this.emitRowEvent()({
      key: source.key,
      beforeKey: target.key,
      fromIndex: source.index,
      toIndex: target.index,
    });
  };
  protected readonly cancelRowDrag = () => this.draggedRow.set(null);
  protected readonly onSelectionEnter = (renderRow: NeuTableRenderRow<T, K>, event: Event) => {
    event.preventDefault();
    event.stopPropagation();
    this.selectRow(renderRow, 'keyboard', event as KeyboardEvent);
  };
  protected readonly onSelectionControlClick = (
    renderRow: NeuTableRenderRow<T, K>,
    event: MouseEvent,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    this.selectRow(renderRow, this.selectionIndicator() === 'radio' ? 'radio' : 'checkbox', event);
  };
  #onHeaderToggle(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.proposeToggleAll()();
  }
  protected readonly showColumn = (columnId: string) =>
    this.proposeLayout()(proposeNeuTableVisibility(this.layout(), columnId, true));
  readonly #hideColumn = (columnId: string) =>
    this.proposeLayout()(proposeNeuTableVisibility(this.layout(), columnId, false));
  readonly #moveColumn = (columnId: string, delta: -1 | 1, event: MouseEvent) => {
    const target = event.currentTarget as HTMLElement | null;
    const scope = target?.closest('neu-table-basic-renderer');
    const focusToken = `move:${columnId}:${delta}`;
    this.proposeLayout()(proposeNeuTableMove(this.allColumns(), this.layout(), columnId, delta));
    afterNextRender(
      () => {
        const replacement = [
          ...(scope?.querySelectorAll<HTMLElement>('[data-layout-focus]') ?? []),
        ].find((candidate) => candidate.dataset['layoutFocus'] === focusToken);
        (replacement ?? (target?.isConnected === true ? target : null))?.focus();
      },
      { injector: this.#injector },
    );
  };
  readonly #cycleColumnPin = (column: NeuTableColumn<T, F>) => {
    const current = this.columnPin(column);
    const next: NeuTableColumnPin = current === null ? 'start' : current === 'start' ? 'end' : null;
    this.proposeLayout()(proposeNeuTablePin(this.layout(), column.id, next));
  };
  protected readonly onColumnDragStart = (columnId: string) => this.#draggedColumnId.set(columnId);
  protected readonly onColumnDrop = (targetId: string, event: DragEvent) => {
    event.preventDefault();
    const sourceId = this.#draggedColumnId();
    this.#draggedColumnId.set(null);
    if (sourceId !== null) {
      this.proposeLayout()(
        proposeNeuTableReorder(this.allColumns(), this.layout(), sourceId, targetId),
      );
    }
  };
  protected readonly cancelColumnDrag = () => this.#draggedColumnId.set(null);
  #applyResize(column: NeuTableColumn<T, F>, width: number): void {
    this.proposeLayout()(proposeNeuTableResize(this.layout(), column, width));
  }
  protected readonly rowClass = (renderRow: NeuTableRenderRow<T, K>) => {
    const value = this.rowOptions().className?.(renderRow.row);
    return Array.isArray(value) ? value.join(' ') : (value ?? null);
  };
}
