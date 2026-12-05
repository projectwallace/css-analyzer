import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { text_shadow_properties } from '../extract/whole-values.ts'
import { define_counting_collector } from './shared.ts'

export function text_shadows<O extends CountOptions = {}>(
	options?: O,
): CollectorDef<CountResult<string, O>> {
	return define_counting_collector(options, function setup(counter) {
		return {
			parse: { values: true },
			declaration: {
				properties: text_shadow_properties.set,
				enter(_node, ctx) {
					const text = ctx.clean_value_text
					if (text !== undefined) {
						counter.add(text, ctx.value!)
					}
				},
			},
		}
	})
}
