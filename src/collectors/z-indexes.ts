import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { z_index_properties } from '../extract/whole-values.ts'
import { define_counting_collector } from './shared.ts'

export function z_indexes<O extends CountOptions = {}>(
	options?: O,
): CollectorDef<CountResult<string, O>> {
	return define_counting_collector(options, function setup(counter) {
		return {
			parse: { values: true },
			declaration: {
				properties: z_index_properties.set,
				enter(_node, ctx) {
					const text = ctx.clean_value_text
					if (text === undefined) {
						return
					}
					counter.add(text, ctx.value!)
				},
			},
		}
	})
}
