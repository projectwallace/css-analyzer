import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { define_counting_collector } from './shared.ts'
import { get_used_animation_names } from './value-helpers.ts'

/** Names used in `animation` and `animation-name` */
export function animation_names<O extends CountOptions = {}>(
	options?: O,
): CollectorDef<CountResult<string, O>> {
	return define_counting_collector(options, function setup(counter) {
		return {
			parse: { values: true },
			declaration: {
				properties: new Set(['animation', 'animation-name']),
				enter(_node, ctx) {
					for (const name of get_used_animation_names(ctx)) {
						counter.add(name, ctx.value!)
					}
				},
			},
		}
	})
}
