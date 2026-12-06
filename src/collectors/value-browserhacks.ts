import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { extract_importants } from '../extract/importants.ts'
import { get_value_browserhacks } from '../values/browserhacks.ts'
import { define_counting_collector } from './shared.ts'

/** Value browserhacks and `!ie` */
export function value_browserhacks(options: CountOptions = {}): CollectorDef<CountResult> {
	return define_counting_collector(options, function setup(counter) {
		return {
			parse: { values: true },
			declaration: {
				enter(node, ctx) {
					if (!ctx.value) {
						return
					}
					for (const match of extract_importants(node)) {
						if (match.text === '!ie') {
							counter.add('!ie', ctx.value)
						}
					}
					if (ctx.clean_value_text === undefined || ctx.is_custom) {
						return
					}
					for (const hack of get_value_browserhacks(ctx.value)) {
						counter.add(hack.hack, ctx.value)
					}
				},
			},
		}
	})
}
