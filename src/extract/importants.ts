import { type Declaration, str_equals } from '@projectwallace/css-parser'
import { type TextMatch, to_match_in } from '../utils/location.ts'

/** `ie` is `true` for a flag that is not `!important`, like `!ie` */
export type ImportantMatch = TextMatch & { ie: boolean }

/** The `!important` flag of a declaration, or another `!` flag (`!ie`): `text` is the flag as written */
export function extract_importants(declaration: Declaration): ImportantMatch[] {
	if (!declaration.is_important) {
		return []
	}
	// `important` is the flag as written: `!important`, `! IMPORTANT`, `!ie`, ...
	const flag = declaration.important!
	const index = declaration.text.lastIndexOf(flag)
	if (index === -1) {
		return []
	}
	const ie = !str_equals('important', flag.substring(1).trim())
	return [{ ...to_match_in(declaration, { index, length: flag.length }), text: flag, ie }]
}
