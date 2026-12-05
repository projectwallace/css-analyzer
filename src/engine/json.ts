import { summarize } from './counter.ts'
import type { CountEntry, CountResult } from './types.ts'

type CountKeys = 'total' | 'total_unique' | 'unique' | 'sequence' | 'by_context'

// A bare count, or `{ count, locations }` where the entries have locations
type JsonEntry<E> = 'locations' extends keyof E
	? {} extends Pick<E, 'locations'>
		? number | E
		: E
	: number

type JsonByContext<T> = 'by_context' extends keyof T
	? NonNullable<T['by_context' & keyof T]> extends Map<string, infer C>
		? {} extends Pick<T, 'by_context' & keyof T>
			? { by_context?: Record<string, Json<C>> }
			: { by_context: Record<string, Json<C>> }
		: {}
	: {}

type JsonCount<T, E> = {
	total: number
	total_unique: number
	uniqueness_ratio: number
	unique: Record<string, JsonEntry<E>>
} & Pick<T, 'sequence' & keyof T> &
	JsonByContext<T> &
	Json<Omit<T, CountKeys>>

/** The JSON-safe shape of an analysis result, following the options it was made with */
export type Json<T> = T extends {
	total: number
	total_unique: number
	unique: Map<unknown, infer E>
}
	? JsonCount<T, E>
	: T extends readonly (infer U)[]
		? Json<U>[]
		: T extends object
			? { [K in keyof T]: Json<T[K]> }
			: T

function count_to_json(result: CountResult<string | number>): Record<string, unknown> {
	const unique: [string, unknown][] = []
	for (const [item, entry] of result.unique as Map<string | number, CountEntry>) {
		unique.push([String(item), entry.locations ? to_json(entry) : entry.count])
	}

	// Object.fromEntries defines own properties, so an item like `__proto__` is kept
	const json: Record<string, unknown> = {
		total: result.total,
		total_unique: result.total_unique,
		uniqueness_ratio: summarize(result).uniqueness_ratio,
		unique: Object.fromEntries(unique),
	}
	const { by_context } = result as { by_context?: Map<string, CountResult<string>> }
	for (const [key, value] of Object.entries(result)) {
		if (key === 'by_context') {
			json.by_context = Object.fromEntries(
				Array.from(by_context!, ([context, counts]) => [context, to_json(counts)]),
			)
		} else if (key !== 'total' && key !== 'total_unique' && key !== 'unique') {
			// `sequence`, and the results next to a count (`selectors.complexity`)
			json[key] = to_json(value)
		}
	}
	return json
}

/** A copy of a result that survives `JSON.stringify`: the Maps are objects, nothing else changes */
export function to_json<T>(result: T): Json<T> {
	if (Array.isArray(result)) {
		return result.map((item) => to_json(item)) as Json<T>
	}
	if (typeof result !== 'object' || result === null) {
		return result as Json<T>
	}
	if ((result as { unique?: unknown }).unique instanceof Map) {
		return count_to_json(result as unknown as CountResult) as Json<T>
	}
	return Object.fromEntries(
		Object.entries(result).map(([key, value]) => [key, to_json(value)]),
	) as Json<T>
}
