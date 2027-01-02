import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { get_parameters } from '../extract/parameters.ts'
import { define_counting_collector, without_sequence } from './shared.ts'

/** Parameter names of `@mixin` and `@function` */
export function parameters(options: CountOptions = {}): CollectorDef<CountResult> {
	return define_counting_collector(without_sequence(options), function (counter) {
		return {
			parse: { atrule_preludes: true },
			atrule(node) {
				for (const parameter of get_parameters(node)) {
					counter.add(parameter.name, parameter)
				}
			},
		}
	})
}
