import { test, expect } from 'vitest'
import { parse } from '@projectwallace/css-parser'
import { extract_parameters } from './parameters.ts'

test.each([
	['@mixin --a(--x, --y <length>: 1px) {}', ['--x', '--y']],
	['@function --a(--x type(<color> | <length>), --y: {1px, 2px}) {}', ['--x', '--y']],
	['@mixin --a {}', []],
	['@apply --a(1px);', []],
])('%s', (css, names) => {
	const matches = extract_parameters(parse(css).first_child!)
	expect(matches.map((m) => m.name)).toEqual(names)
	expect(matches.map((m) => css.slice(m.start_offset, m.end_offset))).toEqual(names)
})
