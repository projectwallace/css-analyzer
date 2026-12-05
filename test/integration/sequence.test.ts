import { test, expect } from 'vitest'
import { analyze } from '../../src/engine/analyzer.ts'
import { atrules, declarations, rules, selectors, specificity } from '../../src/collectors/index.ts'

const css = `
a { color: red }
.b .c { color: blue; margin: 0 }
@media (x) { @supports (y) { .d {} } }
`

test('sequence keeps the numbers in the order they were found (for charts)', () => {
	const result = analyze(css, {
		rules: rules({ sequence: true }),
		selectors: selectors({ sequence: true }),
		specificity: specificity({ sequence: true }),
		declarations: declarations({ sequence: true }),
		atrules: atrules({ sequence: true }),
	})

	expect(result.rules.sizes.sequence?.map(Number)).toEqual([2, 3, 1])
	expect(result.rules.nesting.sequence?.map(Number)).toEqual([0, 0, 2])
	expect(result.selectors.complexity.sequence?.map(Number)).toEqual([1, 3, 1])
	expect(result.selectors.nesting.sequence?.map(Number)).toEqual([0, 0, 2])
	expect(result.specificity.sequence).toEqual(['0,0,1', '0,2,0', '0,1,0'])
	expect(result.declarations.nesting.sequence?.map(Number)).toEqual([0, 0, 0])
	expect(result.atrules.nesting.sequence?.map(Number)).toEqual([0, 1])
})

test('sequence is off by default and only kept for the numeric series', () => {
	const result = analyze(css, { rules: rules(), selectors: selectors({ sequence: true }) })
	// @ts-expect-error: no `sequence` on the type without the option
	expect(result.rules.sizes.sequence).toBeUndefined()
	// @ts-expect-error: only the numeric series have one
	expect(result.selectors.sequence).toBeUndefined()
	// @ts-expect-error: only the numeric series have one
	expect(result.selectors.ids.sequence).toBeUndefined()
	expect(result.selectors.nesting.sequence).toBeDefined()
})
