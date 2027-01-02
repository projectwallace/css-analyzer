import { test, expect } from 'vitest'
import { analyze } from '../engine/analyzer.ts'
import { plain } from '../../test/test-utils.ts'
import { parameters } from './parameters.ts'

test('counts the parameter names of mixins and functions', () => {
	const css = '@mixin --a(--x, --y) {} @function --b(--x) { result: 1 }'
	const result = analyze(css, { result: parameters() }).result
	expect(plain(result)).toMatchObject({ total: 3, unique: { '--x': 2, '--y': 1 } })
})
