import {
	type Atrule,
	type CSSNode,
	type Value,
	is_atrule,
	is_custom,
	is_function,
	str_equals,
	walk,
	walk_values,
} from '@projectwallace/css-parser'
import { to_match } from '../utils/location.ts'
import { type CustomMatch, get_prelude_name } from './mixins.ts'

/** `--name()` in a value is a use of a custom function */
export function get_function_usage(node: CSSNode): CustomMatch | null {
	if (!is_function(node) || !is_custom(node.name)) {
		return null
	}
	// The match covers the name only: `--name`
	return { ...to_match(node, { length: node.name.length }), name: node.name, kind: 'usage' }
}

// The uses in a prelude: `@apply` arguments and parameter defaults. Needs parsed at-rule preludes.
function walk_prelude_usages(node: Atrule, callback: (usage: CustomMatch) => void): void {
	if (!node.has_prelude) {
		return
	}
	const name = node.name
	const is_apply = str_equals('apply', name)
	if (!is_apply && !str_equals('mixin', name) && !str_equals('function', name)) {
		return
	}
	const start = node.prelude.start
	walk(node.prelude, function (child) {
		const usage = get_function_usage(child)
		// `@apply --name()` is parsed as a function, but is a mixin
		if (usage && !(is_apply && usage.start_offset === start)) {
			callback(usage)
		}
	})
}

/** `@function --name()` is a definition (give it the at-rule); `--name()` in a value (give it the value) a usage */
export function extract_functions(node: Value | CSSNode): CustomMatch[] {
	if (is_atrule(node)) {
		const found: CustomMatch[] = []
		const match = str_equals('function', node.name) && get_prelude_name(node)
		if (match) {
			found.push({ ...match, kind: 'definition' })
		}
		walk_prelude_usages(node, (usage) => found.push(usage))
		return found
	}
	const found: CustomMatch[] = []
	walk_values(node as Value, function (child) {
		const usage = get_function_usage(child)
		if (usage) {
			found.push(usage)
		}
	})
	return found
}
