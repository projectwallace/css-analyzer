import type { Declaration } from '@projectwallace/css-parser'
import { type TextMatch, to_match_in } from '../utils/location.ts'

/** The `!important` flag of a declaration, or another `!` flag (`!ie`): `text` is the flag as written */
export function extract_importants(declaration: Declaration): TextMatch[] {
	if (!declaration.is_important) {
		return []
	}
	// `important` is the flag as written: `!important`, `! IMPORTANT`, `!ie`, ...
	const flag = declaration.important!
	const index = declaration.text.lastIndexOf(flag)
	if (index === -1) {
		return []
	}
	return [{ ...to_match_in(declaration, { index, length: flag.length }), text: flag }]
}
