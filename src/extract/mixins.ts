import {
	type Atrule,
	type CSSNode,
	is_atrule,
	is_atrule_prelude,
	is_function,
	is_identifier,
	str_equals,
} from '@projectwallace/css-parser'
import { type NamedMatch, to_match } from '../utils/location.ts'

export type CustomMatch = NamedMatch & { kind: 'definition' | 'usage' }

// The name in a prelude like `--name(--a, --b)` or `--name`. Needs parsed at-rule preludes.
// An invalid prelude is left unparsed, and has no name.
export function get_prelude_name(node: Atrule): NamedMatch | null {
	const prelude = node.has_prelude ? node.prelude : undefined
	const first = prelude && is_atrule_prelude(prelude) ? prelude.first_child : null
	if (!first || !(is_identifier(first) || is_function(first))) {
		return null
	}
	const name = is_function(first) ? first.name : first.text
	return { ...to_match(first, { length: name.length }), name }
}

/** `@mixin --name` is a definition, `@apply --name` a usage */
export function extract_mixins(node: CSSNode): CustomMatch[] {
	if (!is_atrule(node)) {
		return []
	}
	const kind = str_equals('mixin', node.name)
		? 'definition'
		: str_equals('apply', node.name)
			? 'usage'
			: undefined
	const match = kind && get_prelude_name(node)
	return match ? [{ ...match, kind }] : []
}
