import { test, expect } from 'vitest'
import { parse } from '@projectwallace/css-parser'
import { analyze } from '../../src/engine/analyzer.ts'
import { functions, mixins, parameters } from '../../src/collectors/index.ts'
import { extract_functions, extract_mixins, extract_parameters } from '../../src/extract/index.ts'
import type { Location } from '../../src/utils/location.ts'

const css = [
	'@function --f(--a: --g()) { result: 1 }',
	'@mixin --m(',
	'\t--x,',
	'\t--y: --g()',
	') {}',
	'a {',
	'\t@apply --m(--f(1px));',
	'\twidth: calc(1px + --f());',
	'}',
].join('\n')

// `[source text, line, column]`, so that a wrong offset shows up as wrong text
function at(location: Location): [string, number, number] {
	return [css.slice(location.start_offset, location.end_offset), location.line, location.column]
}

const atrules: ReturnType<typeof parse>[] = []
parse(css).for_each((node) => {
	atrules.push(node as ReturnType<typeof parse>)
})
const [function_rule, mixin_rule, style_rule] = atrules

test('extract_functions() points at definitions and at uses in preludes', () => {
	expect(extract_functions(function_rule!).map((match) => at(match))).toEqual([
		['--f', 1, 11],
		['--g', 1, 20],
	])
	expect(extract_functions(mixin_rule!).map((match) => at(match))).toEqual([['--g', 4, 7]])
})

test('extract_mixins() and extract_parameters() point at the name', () => {
	expect(extract_mixins(mixin_rule!).map((match) => at(match))).toEqual([['--m', 2, 8]])
	expect(extract_parameters(mixin_rule!).map((match) => at(match))).toEqual([
		['--x', 3, 2],
		['--y', 4, 2],
	])
})

test('extractors point at uses in a style rule', () => {
	const block = style_rule!.first_child!.next_sibling!
	const apply = block.first_child!
	const declaration = apply.next_sibling!
	expect(extract_mixins(apply).map((match) => at(match))).toEqual([['--m', 7, 9]])
	expect(extract_functions(apply).map((match) => at(match))).toEqual([['--f', 7, 13]])
	expect(extract_functions(declaration.first_child!).map((match) => at(match))).toEqual([
		['--f', 8, 20],
	])
})

test('collectors report where names are defined', () => {
	const result = analyze(css, {
		functions: functions({ locations: true }),
		mixins: mixins({ locations: true }),
		parameters: parameters({ locations: true }),
	})
	expect(result.functions.unique.get('--f')!.locations!.map((match) => at(match))).toEqual([
		['@function --f(--a: --g()) { result: 1 }', 1, 1],
	])
	expect(result.mixins.unique.get('--m')!.locations!.map((match) => at(match))).toEqual([
		['@mixin --m(\n\t--x,\n\t--y: --g()\n) {}', 2, 1],
	])
	expect(result.parameters.unique.get('--y')!.locations!.map((match) => at(match))).toEqual([
		['--y: --g()', 4, 2],
	])
})
