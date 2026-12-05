import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { get_value_weight } from './complexity.ts'
import { define_counting_collector } from './shared.ts'

/** Complexity of every value */
export function value_complexity<O extends CountOptions = {}>(
	options?: O,
): CollectorDef<CountResult<number, O>> {
	return define_counting_collector<number, O>(options, function setup(counter) {
		return {
			parse: { values: true },
			declaration: {
				enter(_node, ctx) {
					if (!ctx.value) {
						return
					}
					counter.add(get_value_weight(ctx), ctx.value)
				},
			},
		}
	})
}
