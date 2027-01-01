import {
	type CSSNode,
	type Parameter,
	is_atrule,
	is_atrule_prelude,
	is_parameter,
	str_equals,
} from '@projectwallace/css-parser'
import { type NamedMatch, to_match } from '../utils/location.ts'

// The parameters in a `@mixin` or `@function` prelude
export function get_parameters(node: CSSNode): Parameter[] {
	const parameters: Parameter[] = []
	if (
		is_atrule(node) &&
		node.has_prelude &&
		is_atrule_prelude(node.prelude) &&
		(str_equals('mixin', node.name) || str_equals('function', node.name))
	) {
		node.prelude.for_each(function (child) {
			if (is_parameter(child)) {
				parameters.push(child)
			}
		})
	}
	return parameters
}

/** The parameter names of a `@mixin` or `@function` */
export function extract_parameters(node: CSSNode): NamedMatch[] {
	const matches: NamedMatch[] = []
	for (const parameter of get_parameters(node)) {
		const name = parameter.name
		// The match covers the name only, not the type or default
		matches.push(Object.assign(to_match(parameter, { length: name.length }), { name }))
	}
	return matches
}
