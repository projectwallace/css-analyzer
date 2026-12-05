import { create_counter } from '../engine/counter.ts'
import { define_collector } from '../engine/define-collector.ts'
import type { Counter } from '../engine/counter.ts'
import type {
	CollectorDef,
	CollectorInstance,
	CountOptions,
	CountItem,
	CountResult,
	DeclarationContext,
} from '../engine/types.ts'

export type Normalize = 'lowercase' | 'none'

// Most collectors just count strings: this wires a counter to a handler set
// and returns the standard count result.
export function define_counting_collector<
	T extends CountItem = string,
	O extends CountOptions = {},
>(
	options: O | undefined,
	setup: (counter: Counter<T>) => Omit<CollectorInstance<CountResult<T, O>>, 'result'>,
): CollectorDef<CountResult<T, O>> {
	return define_collector<CountResult<T, O>>(function init() {
		const counter = create_counter<T>(options)
		// The counter is wide, `O` says which of the optional fields the options turned on
		return { ...setup(counter), result: () => counter.result() as CountResult<T, O> }
	})
}

/** Options for counters that only need counts (sequences are for numeric series) */
export function without_sequence(options: CountOptions | undefined): CountOptions {
	return { locations: options?.locations }
}

/** The property to count under, following the `property` option of context collectors */
export function get_context_property(
	ctx: DeclarationContext,
	mode: 'normalized' | 'as_written' | undefined,
): string {
	return mode === 'as_written' ? ctx.raw_property : ctx.property
}
