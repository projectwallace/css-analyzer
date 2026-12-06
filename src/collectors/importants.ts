import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'
import { extract_importants } from '../extract/importants.ts'
import { define_counting_collector, type Normalize } from './shared.ts'

export type ImportantsOptions = CountOptions & {
	/** `none` keeps the case as written */
	normalize?: Normalize
}

/** The `!important` flags of declarations, and other flags like `!ie` */
export function importants(options: ImportantsOptions = {}): CollectorDef<CountResult> {
	const lowercase = options.normalize !== 'none'

	return define_counting_collector(options, function setup(counter) {
		return {
			declaration: {
				enter(node) {
					for (const match of extract_importants(node)) {
						counter.add(lowercase ? match.text.toLowerCase() : match.text, node)
					}
				},
			},
		}
	})
}
