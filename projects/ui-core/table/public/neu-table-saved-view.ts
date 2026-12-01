import { isNeuTableFilterRule } from '../internal/query-ui/neu-table-query-transitions';
import type {
  NeuFilterConstraint,
  NeuFilterExpression,
  NeuSortEntry,
  NeuTableColumn,
  NeuTableLayoutState,
  NeuTableQuery,
} from './neu-table.types';

export interface NeuTableViewState<F extends string> {
  readonly query: NeuTableQuery<F>;
  readonly layout: NeuTableLayoutState;
}

export interface NeuTableSavedView<F extends string> extends NeuTableViewState<F> {
  readonly version: 1;
}

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type TableFilterRule = NeuFilterConstraint<string>['rule'];

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneJson(value: unknown, ancestors = new Set<object>()): JsonValue {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!Array.isArray(value) && !isRecord(value)) {
    throw new TypeError('Table view filter values must be JSON-compatible');
  }
  if (ancestors.has(value)) throw new TypeError('Table view filter values must be acyclic');
  ancestors.add(value);
  try {
    return Array.isArray(value)
      ? Array.from(value, (entry) => cloneJson(entry, ancestors))
      : Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, cloneJson(entry, ancestors)]));
  } finally {
    ancestors.delete(value);
  }
}

function cloneFilter<F extends string>(
  filter: NeuFilterExpression<F>,
): NeuFilterExpression<F> {
  return filter.kind === 'condition'
    ? { kind: 'condition', field: filter.field, rule: filter.rule, value: cloneJson(filter.value) }
    : { kind: 'group', operator: filter.operator, children: filter.children.map(cloneFilter) };
}

/**
 * Takes a detached, versioned snapshot for application-owned storage.
 * Filter values must be JSON-compatible. Other values raise a TypeError.
 */
export function captureNeuTableView<F extends string>(
  query: NeuTableQuery<F>,
  layout: NeuTableLayoutState,
): NeuTableSavedView<F> {
  return {
    version: 1,
    query: {
      page: query.page,
      pageSize: query.pageSize,
      search: query.search,
      sort: query.sort.map(({ field, direction }) => ({ field, direction })),
      filters: query.filters === null ? null : cloneFilter(query.filters),
    },
    layout: {
      order: [...layout.order],
      hidden: [...layout.hidden],
      widths: { ...layout.widths },
      pinnedStart: [...layout.pinnedStart],
      pinnedEnd: [...layout.pinnedEnd],
    },
  };
}

function readFilter<F extends string>(
  filter: unknown,
  fields: ReadonlyMap<string, F>,
  rulesByField: ReadonlyMap<F, ReadonlySet<TableFilterRule>>,
  ancestors: Set<object>,
): NeuFilterExpression<F> | null {
  if (!isRecord(filter) || ancestors.has(filter)) throw new TypeError('Invalid table view filter');
  const { kind, operator, children } = filter;
  if (kind === 'condition') {
    const { field, rule, value } = filter;
    if (typeof field !== 'string' || typeof rule !== 'string' || !isNeuTableFilterRule(rule)) {
      throw new TypeError('Invalid table view filter condition');
    }
    const currentField = fields.get(field);
    if (currentField === undefined || rulesByField.get(currentField)?.has(rule) === false) return null;
    return { kind: 'condition', field: currentField, rule, value: cloneJson(value) };
  }
  if (
    kind !== 'group' ||
    (operator !== 'and' && operator !== 'or') ||
    !Array.isArray(children)
  ) {
    throw new TypeError('Invalid table view filter group');
  }
  ancestors.add(filter);
  try {
    const restoredChildren = children
      .map((child) => readFilter(child, fields, rulesByField, ancestors))
      .filter((child) => child !== null);
    return restoredChildren.length ? { kind, operator, children: restoredChildren } : null;
  } finally {
    ancestors.delete(filter);
  }
}

function readColumnIds(value: unknown, knownIds: ReadonlySet<string>): string[] {
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string')) {
    throw new TypeError('Invalid table view column IDs');
  }
  return [...new Set<string>(value)].filter((id) => knownIds.has(id));
}

function readLayout(
  value: unknown,
  knownIds: ReadonlySet<string>,
): NeuTableLayoutState {
  if (!isRecord(value) || !isRecord(value['widths'])) throw new TypeError('Invalid table view layout');
  const widthEntries = Object.entries(value['widths']).map(([id, width]) => {
    if (typeof width !== 'string') throw new TypeError('Invalid table view column width');
    return [id, width] as const;
  });
  const pinnedStart = readColumnIds(value['pinnedStart'], knownIds);
  const start = new Set(pinnedStart);
  return {
    order: readColumnIds(value['order'], knownIds),
    hidden: readColumnIds(value['hidden'], knownIds),
    widths: Object.fromEntries(widthEntries.filter(([id]) => knownIds.has(id))),
    pinnedStart,
    pinnedEnd: readColumnIds(value['pinnedEnd'], knownIds).filter((id) => !start.has(id)),
  };
}

function readSort<F extends string>(
  value: unknown,
  fields: ReadonlyMap<string, F>,
): NeuSortEntry<F>[] {
  if (!Array.isArray(value)) throw new TypeError('Invalid table view sort');
  const sort: NeuSortEntry<F>[] = [];
  const seen = new Set<F>();
  for (const entry of value) {
    if (!isRecord(entry)) throw new TypeError('Invalid table view sort entry');
    const { field: name, direction } = entry;
    if (typeof name !== 'string' || (direction !== 'asc' && direction !== 'desc')) {
      throw new TypeError('Invalid table view sort entry');
    }
    const field = fields.get(name);
    if (field === undefined || seen.has(field)) continue;
    seen.add(field);
    sort.push({ field, direction });
  }
  return sort;
}

/**
 * Reads a stored snapshot using the current column schema. Removed columns and
 * obsolete filter rules are discarded. New columns use their current defaults.
 * Returns null for a malformed snapshot or an unsupported version.
 */
export function restoreNeuTableView<T, F extends string>(
  snapshot: unknown,
  columns: readonly NeuTableColumn<T, F>[],
): NeuTableViewState<F> | null {
  if (!isRecord(snapshot) || snapshot['version'] !== 1 || !isRecord(snapshot['query'])) return null;
  const { page, pageSize, search, sort, filters } = snapshot['query'];
  if (
    typeof page !== 'number' || !Number.isSafeInteger(page) || page < 0 ||
    typeof pageSize !== 'number' || !Number.isSafeInteger(pageSize) || pageSize < 1 ||
    typeof search !== 'string'
  ) return null;

  const fields = new Map<string, F>();
  const rulesByField = new Map<F, Set<TableFilterRule>>();
  for (const column of columns) {
    for (const field of [column.field, column.sort?.field, column.filter?.field]) {
      if (field !== undefined) fields.set(field, field);
    }
    if (column.filter) {
      const { field, rules } = column.filter;
      const fieldRules = rulesByField.get(field) ?? new Set<TableFilterRule>();
      rules.forEach((rule) => fieldRules.add(rule));
      rulesByField.set(field, fieldRules);
    }
  }

  try {
    return {
      query: {
        page,
        pageSize,
        search,
        sort: readSort(sort, fields),
        filters: filters === null ? null : readFilter(filters, fields, rulesByField, new Set()),
      },
      layout: readLayout(snapshot['layout'], new Set(columns.map((column) => column.id))),
    };
  } catch {
    return null;
  }
}
