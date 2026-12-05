import { FUNCTION } from '@projectwallace/css-parser'
import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { is_gradient } from '../extract/gradients.ts'
import { define_counting_collector } from './shared.ts'

export function gradients<O extends CountOptions = {}>(
	options?: O,
): CollectorDef<CountResult<string, O>> {
	return define_counting_collector(options, function setup(counter) {
		return {
			value: {
				types: [FUNCTION],
				enter(node) {
					if (is_gradient(node)) {
						counter.add(node.text, node)
					}
				},
			},
		}
	})
}
