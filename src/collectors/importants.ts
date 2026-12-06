import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { extract_importants } from '../extract/importants.ts'
import { define_counting_collector } from './shared.ts'

/** The `!important` and `!ie` flags of declarations */
export function importants(options: CountOptions = {}): CollectorDef<CountResult> {
	return define_counting_collector(options, function setup(counter) {
		return {
			declaration: {
				enter(node) {
					for (const match of extract_importants(node)) {
						counter.add(match.text, node)
					}
				},
			},
		}
	})
}
