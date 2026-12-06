import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { extract_importants } from '../extract/importants.ts'
import { get_value_browserhacks } from '../values/browserhacks.ts'
import { define_counting_collector, type Normalize } from './shared.ts'

export type ValueBrowserhacksOptions = CountOptions & {
	/** Lowercases `!ie`; `none` keeps the case as written */
	normalize?: Normalize
}

/** Value browserhacks and `!ie` */
export function value_browserhacks(
	options: ValueBrowserhacksOptions = {},
): CollectorDef<CountResult> {
	const lowercase = options.normalize !== 'none'

	return define_counting_collector(options, function setup(counter) {
		return {
			parse: { values: true },
			declaration: {
				enter(node, ctx) {
					if (!ctx.value) {
						return
					}
					for (const match of extract_importants(node)) {
						if (match.ie) {
							counter.add(lowercase ? match.text.toLowerCase() : match.text, ctx.value)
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
