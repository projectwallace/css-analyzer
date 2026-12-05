import { summarize } from './counter.ts'
import type { CountResult, Location } from './types.ts'

type CountKeys = 'total' | 'total_unique' | 'unique' | 'sequence' | 'locations' | 'by_context'

type JsonCount<T extends CountResult<string | number>> = {
	total: number
	total_unique: number
	uniqueness_ratio: number
	/** Item to count */
	unique: Record<string, number>
	/** Item to locations, only with `locations: true` */
	locations?: Record<string, Location[]>
} & Pick<T, 'sequence'> &
	(T extends { by_context?: Map<string, infer C> }
		? { by_context?: Record<string, Json<C>> }
		: {}) & { [K in Exclude<keyof T, CountKeys>]: Json<T[K]> }

/** The JSON-safe shape of an analysis result */
export type Json<T> =
	T extends CountResult<string | number>
		? JsonCount<T>
		: T extends readonly (infer U)[]
			? Json<U>[]
			: T extends object
				? { [K in keyof T]: Json<T[K]> }
				: T

type CountWithContexts = CountResult<string | number> & {
	by_context?: Map<string, CountResult<string | number>>
}

function is_count_result(value: object): value is CountWithContexts {
	return 'unique' in value && value.unique instanceof Map
}

function count_to_json(result: CountWithContexts): Record<string, unknown> {
	const { total, total_unique, unique, by_context, ...rest } = result

	const counts: [string, number][] = []
	const locations: [string, Location[]][] = []
	for (const [item, entry] of unique) {
		counts.push([String(item), entry.count])
		if (entry.locations) {
			locations.push([String(item), entry.locations])
		}
	}

	// Object.fromEntries defines own properties, so an item like `__proto__` is kept
	const json: Record<string, unknown> = {
		total,
		total_unique,
		uniqueness_ratio: summarize(result).uniqueness_ratio,
		unique: Object.fromEntries(counts),
	}
	if (locations.length > 0) {
		json.locations = Object.fromEntries(locations)
	}
	if (by_context) {
		json.by_context = by_context_to_json(by_context)
	}
	// `sequence` and the results next to a count (`selectors.complexity`)
	for (const [key, value] of Object.entries(rest)) {
		json[key] = to_json(value)
	}
	return json
}

function by_context_to_json(by_context: Map<string, CountResult<string | number>>) {
	const entries: [string, unknown][] = []
	for (const [context, counts] of by_context) {
		entries.push([context, to_json(counts)])
	}
	return Object.fromEntries(entries)
}

/** A copy of a result that survives `JSON.stringify`: counts become objects, nothing else changes */
export function to_json<T>(result: T): Json<T>
// The overload is the contract; TypeScript can't check a conditional type against what the body returns
export function to_json(result: unknown): unknown {
	if (Array.isArray(result)) {
		return result.map((item) => to_json(item))
	}
	if (typeof result !== 'object' || result === null) {
		return result
	}
	if (is_count_result(result)) {
		return count_to_json(result)
	}
	return Object.fromEntries(Object.entries(result).map(([key, value]) => [key, to_json(value)]))
}
