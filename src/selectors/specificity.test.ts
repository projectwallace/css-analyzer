import { test, expect, describe } from 'vitest'
import { parse_selector } from '@projectwallace/css-parser/parse-selector'
import {
	get_specificity,
	compare_specificity,
	max_specificity,
	type Specificity,
} from './specificity.ts'

test('get_specificity returns the specificity of one selector', () => {
	expect(get_specificity(parse_selector('a.b'))).toEqual([0, 1, 1])
	expect(get_specificity(parse_selector('#c'))).toEqual([1, 0, 0])
})

test('compare_specificity sorts ascending', () => {
	expect(compare_specificity([0, 1, 0], [0, 0, 5])).toBeGreaterThan(0)
	expect(compare_specificity([0, 0, 1], [0, 0, 1])).toBe(0)
	expect(compare_specificity([1, 0, 0], [2, 0, 0])).toBeLessThan(0)
})

// Examples from https://drafts.csswg.org/selectors-4/#specificity-rules and bramus/specificity
test.each<[string, [number, number, number]]>([
	['*', [0, 0, 0]],
	['li', [0, 0, 1]],
	['ul li', [0, 0, 2]],
	['ul ol+li', [0, 0, 3]],
	['h1 + *[rel=up]', [0, 1, 1]],
	['ul ol li.red', [0, 1, 3]],
	['li.red.level', [0, 2, 1]],
	['#x34y', [1, 0, 0]],
	['#md\\:hidden', [1, 0, 0]],
	['#\\31 23', [1, 0, 0]],
	['.md\\:hidden', [0, 1, 0]],
	['#s12:not(foo)', [1, 0, 1]],
	['.foo > #bar', [1, 1, 0]],
	['a[href]', [0, 1, 1]],
	['a:hover', [0, 1, 1]],
	['p::before', [0, 0, 2]],
	['::-webkit-scrollbar', [0, 0, 1]],
	[':where(#id, .class)', [0, 0, 0]],
	[':is(#id, .class)', [1, 0, 0]],
	[':not(span, strong#foo)', [1, 0, 1]],
	['a:has(> img.logo)', [0, 1, 2]],
	['li:nth-child(2n + 1)', [0, 1, 1]],
	['li:nth-child(2n + 1 of .odd, #special)', [1, 1, 1]],
	['li:nth-child(2 of .a.b.c)', [0, 4, 1]],
	[':host', [0, 1, 0]],
	[':host(.a.b.c)', [0, 4, 0]],
	[':host(#a.b)', [1, 2, 0]],
	[':host-context(.a.b)', [0, 3, 0]],
	['::part(label)', [0, 0, 1]],
	['::highlight(name)', [0, 0, 1]],
	['::highlight(*)', [0, 0, 0]],
	['::highlight', [0, 0, 0]],
	[':any(.a)', [0, 1, 0]],
	[':-webkit-any(.a)', [0, 1, 0]],
	[':any()', [0, 0, 0]],
	[':-moz-any(a, b)', [0, 0, 1]],
	['::view-transition-group(*)', [0, 0, 0]],
	['::view-transition-group(root)', [0, 0, 1]],
	['::view-transition-image-pair(root)', [0, 0, 1]],
	['::view-transition-old(root)', [0, 0, 1]],
	['::view-transition-new(*)', [0, 0, 0]],
	['ns|*', [0, 0, 0]],
	['*|*', [0, 0, 0]],
	['a\\|b|*', [0, 0, 0]],
	['a\\|b|div', [0, 0, 1]],
	['ns|\\*', [0, 0, 1]],
	['::cue', [0, 0, 1]],
	['::cue()', [0, 0, 1]],
	['::cue(b)', [0, 0, 2]],
	['::CUE(b)', [0, 0, 2]],
	['::cue(b, #bar)', [1, 0, 1]],
	['::cue-region(.foo)', [0, 1, 1]],
	[':is(#a::before, .b)', [0, 1, 0]],
	['div:is(::before)', [0, 0, 1]],
	[':is(:before, .b)', [0, 1, 0]],
	[':is(:not(#a::before), .b)', [0, 1, 0]],
	[':is(:has(#a::after), .b)', [0, 1, 0]],
	[':is(:nth-child(2n of #a::before), .b)', [0, 1, 0]],
	[':is(#a:where(::before), .b)', [1, 0, 0]],
	[':is(#a:is(::before), .b)', [1, 0, 0]],
	[':is(:\\62 efore, .b)', [0, 1, 0]],
	[':not(#a::before)', [1, 0, 1]],
	['::view-transition-group-children(*)', [0, 0, 0]],
	['::view-transition-group-children(root)', [0, 0, 1]],
	['::view-transition-group(*.cls)', [0, 0, 1]],
	['::view-transition-group(* /* all */)', [0, 0, 0]],
	['::highlight(/* all */ *)', [0, 0, 0]],
	['::view-transition-old', [0, 0, 0]],
	['::view-transition-old()', [0, 0, 0]],
	['::VIEW-TRANSITION-NEW(*)', [0, 0, 0]],
	[':\\where(#id)', [0, 0, 0]],
	[':w\\68 ere(#id)', [0, 0, 0]],
	[':\\is(#id)', [1, 0, 0]],
	[':\\nth-child(2n of #id)', [1, 1, 0]],
	[':\\host(#id)', [1, 1, 0]],
	[':\\62 efore', [0, 0, 1]],
	['::\\slotted(#id)', [1, 0, 1]],
	['::\\highlight(*)', [0, 0, 0]],
	['::c\\ue(b)', [0, 0, 2]],
	[':\\28', [0, 1, 0]],
	['ns|a', [0, 0, 1]],
	['*|a', [0, 0, 1]],
])('specificity of "%s"', (selector, expected) => {
	expect(get_specificity(parse_selector(selector))).toEqual(expected)
})

describe('max_specificity', () => {
	test.each<[string, Specificity[], Specificity]>([
		['an empty list', [], [0, 0, 0]],
		['a single entry', [[0, 1, 2]], [0, 1, 2]],
		[
			'the highest id count wins',
			[
				[0, 5, 5],
				[1, 0, 0],
				[0, 9, 9],
			],
			[1, 0, 0],
		],
		[
			'then classes',
			[
				[0, 1, 9],
				[0, 2, 0],
				[0, 1, 0],
			],
			[0, 2, 0],
		],
		[
			'then types',
			[
				[0, 0, 1],
				[0, 0, 3],
				[0, 0, 2],
			],
			[0, 0, 3],
		],
		[
			'equal entries',
			[
				[0, 1, 0],
				[0, 1, 0],
			],
			[0, 1, 0],
		],
	])('finds the highest of %s', (_name, list, expected) => {
		expect(max_specificity(list)).toEqual(expected)
	})

	test('an empty list gives the same answer every time', () => {
		expect(max_specificity([])).toEqual([0, 0, 0])
		expect(max_specificity([])).toEqual([0, 0, 0])
	})

	test('does not change the list it is given', () => {
		const list: Specificity[] = [
			[0, 0, 3],
			[1, 0, 0],
			[0, 2, 0],
		]
		const copy = structuredClone(list)
		max_specificity(list)
		expect(list).toEqual(copy)
	})
})
