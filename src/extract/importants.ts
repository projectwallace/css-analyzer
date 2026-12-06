import { type Declaration, str_equals } from '@projectwallace/css-parser'
import { type TextMatch, to_match_in } from '../utils/location.ts'

/** The `!important` or `!ie` flag of a declaration: `text` is `!important`, or `!ie` for any other flag */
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
	const text = str_equals('important', flag.substring(1).trim()) ? '!important' : '!ie'
	return [{ ...to_match_in(declaration, { index, length: flag.length }), text }]
}
