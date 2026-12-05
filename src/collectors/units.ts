import { DIMENSION } from '@projectwallace/css-parser'
import { create_context_counter } from '../engine/counter.ts'
import { define_collector } from '../engine/define-collector.ts'
import type {
	CollectorDef,
	ContextCountOptions,
	CountResult,
	WithContexts,
} from '../engine/types.ts'
import { unit_of } from '../extract/units.ts'
import { get_context_property } from './shared.ts'

/** Units of every dimension (`px`, `s`, ...), lowercased */
export function units<O extends ContextCountOptions = {}>(
	options?: O,
): CollectorDef<WithContexts<CountResult<string, Omit<O, 'sequence'>>, O>> {
	return define_collector<WithContexts<CountResult<string, Omit<O, 'sequence'>>, O>>(
		function init() {
			const counter = create_context_counter(options)
			return {
				parse: { values: true },
				value: {
					types: [DIMENSION],
					enter(node, ctx) {
						const unit = unit_of(node, ctx.property)
						if (unit !== '') {
							counter.add(unit.toLowerCase(), get_context_property(ctx, options?.property), node)
						}
					},
				},
				result: () => counter.result() as WithContexts<CountResult<string, Omit<O, 'sequence'>>, O>,
			}
		},
	)
}
