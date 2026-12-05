import { test, expect, expectTypeOf } from 'vitest'
import { analyze, to_json } from '../../src/index.ts'
import { analyze_all } from '../../src/presets/index.ts'
import {
	atrules,
	colors,
	rules,
	selectors,
	specificity,
	summarize_specificity,
} from '../../src/collectors/index.ts'
import type { Location } from '../../src/engine/types.ts'

const css = `
@charset "utf-8";
@import url("a.css") layer(base) supports(display: grid);
@layer base, theme;
@property --brand { syntax: '<color>'; inherits: false; initial-value: red }
@font-face { font-family: Foo; src: url(data:font/woff2;base64,AAAA) }
@keyframes spin { from { opacity: 0 } to { opacity: 1 } }
@container card (min-width: 20em) { .a { color: red } }
@media (min-width: 40em) and (max-width: 60em) { a:hover { color: #f00 } }
@supports (display: grid) { .b { display: grid } }
@scope (.card) { img { border: 1px solid blue } }
.a:not(.b)::before, #c > d + e[href] { animation: spin 1s ease-in; color: var(--brand); margin: 0 auto; z-index: 2 }
.a { font: 12px/1.5 "Fira Sans", sans-serif; border-radius: 4px; box-shadow: 0 0 1px red; width: calc(1px + 2%) }
.empty {}
`

type Leaf = [path: string[], value: unknown]

// Every value of a result with its path. Maps are read as objects, and a count entry is read the
// way `to_json` writes it: `unique[item]` is the count, the locations are listed in `locations[item]`.
function flatten(value: unknown, path: string[] = []): Leaf[] {
	if (typeof value !== 'object' || value === null) {
		return [[path, value]]
	}
	const entries: [unknown, unknown][] = value instanceof Map ? [...value] : Object.entries(value)
	if (entries.length === 0) {
		return [[path, Array.isArray(value) ? [] : {}]]
	}
	const is_unique = value instanceof Map && path.at(-1) === 'unique'
	const leaves: Leaf[] = []
	for (const [key, child] of entries) {
		const next = [...path, String(key)]
		if (is_unique) {
			const { count, locations } = child as { count: number; locations?: Location[] }
			leaves.push([next, count])
			if (locations) {
				leaves.push(...flatten(locations, [...path.slice(0, -1), 'locations', String(key)]))
			}
		} else {
			leaves.push(...flatten(child, next))
		}
	}
	return leaves
}

/** The paths in the result that the json does not have, or has with another value */
function find_missing(result: unknown, json: unknown): string[] {
	const found = new Map(flatten(json).map(([path, value]) => [path.join('\0'), value]))
	return flatten(result)
		.filter(([path, value]) => JSON.stringify(found.get(path.join('\0'))) !== JSON.stringify(value))
		.map(([path]) => path.join('.'))
}

test.each([[undefined], [{ locations: true }]])(
	'analyze_all survives JSON, loses nothing, with options %j',
	(options) => {
		const result = analyze_all(css, options)
		const json = to_json(result)

		expect(JSON.parse(JSON.stringify(json))).toEqual(json)
		expect(find_missing(result, json)).toEqual([])
		// Not an empty tree
		expect(json.selectors.total).toBeGreaterThan(0)
		expect(json.atrules.media.features.total).toBe(result.atrules.media.features.total)
		expect(json.atrules.media.features.total).toBeGreaterThan(0)
		expect(json.colors.by_context).toBeDefined()
	},
)

test('nested selector results are kept', () => {
	const { selectors: result } = analyze(css, { selectors: selectors() })
	const json = to_json(result)

	expect(json.unique['.a']).toBe(result.unique.get('.a')?.count)
	expect(json.unique['.a']).toBeGreaterThan(0)
	expect(json.complexity.total).toBe(result.complexity.total)
	expect(json.complexity.unique).toEqual(
		Object.fromEntries([...result.complexity.unique].map(([item, { count }]) => [item, count])),
	)
	expect(json.pseudo_classes.unique).toEqual({ hover: 1, not: 1 })
	expect(json.pseudo_elements.unique).toEqual({ before: 1 })
	expect(json.combinators.total).toBeGreaterThan(0)
})

test('nested at-rule results are kept', () => {
	const json = to_json(analyze(css, { atrules: atrules() }).atrules)

	expect(json.media.features.unique['min-width']).toBeGreaterThan(0)
	expect(json.media.features.unique['max-width']).toBe(1)
	expect(json.supports.unique).toEqual({ 'display: grid': 1, '(display: grid)': 1 })
	expect(json.keyframes.defined).toEqual(['spin'])
	expect(json.keyframes.used).toEqual(['spin'])
	expect(json.layers.defined).toEqual(['base', 'theme'])
	expect(json.containers.names.unknown).toEqual(['card'])
	expect(json.properties.defined).toEqual(['--brand'])
	expect(json.imports.total).toBe(1)
	expect(json.charsets.total).toBe(1)
})

test('arrays stay arrays', () => {
	const json = to_json(analyze(css, { atrules: atrules() }).atrules)

	expect(Array.isArray(json.font_faces.items)).toBe(true)
	expect(json.font_faces.items).toHaveLength(1)
	expect(Array.isArray(json.keyframes.used)).toBe(true)
	expectTypeOf(json.font_faces.items).toEqualTypeOf<Record<string, string>[]>()
	expectTypeOf(json.keyframes.defined).toEqualTypeOf<string[]>()
})

test('font face locations only exist with locations', () => {
	const without = to_json(analyze(css, { atrules: atrules() }).atrules)
	const json = to_json(analyze(css, { atrules: atrules({ locations: true }) }).atrules)

	expect(JSON.stringify(without.font_faces)).not.toContain('locations')
	expect(json.font_faces.locations).toHaveLength(1)
	expectTypeOf(json.font_faces.locations).toEqualTypeOf<Location[] | undefined>()
})

test('numeric series keep their sequence and are not summarized', () => {
	const { rules: result } = analyze(css, { rules: rules({ sequence: true }) })
	const json = to_json(result)

	expect(json.sizes.sequence).toEqual(result.sizes.sequence)
	expect(json.sizes).not.toHaveProperty('summary')
	expectTypeOf(json.sizes.sequence).toEqualTypeOf<number[] | undefined>()
})

test('specificity is a plain count, summaries are added by the caller', () => {
	const { s } = analyze(css, { s: specificity() })
	const json = to_json(s)

	expect(Object.keys(json.unique).sort()).toEqual([...s.unique.keys()].sort())
	expect(json.unique['0,1,0']).toBe(s.unique.get('0,1,0')?.count)
	expect(json).not.toHaveProperty('summary')
	expect(
		JSON.parse(JSON.stringify({ ...json, summary: summarize_specificity(s) })).summary,
	).toEqual(summarize_specificity(s))
})

test('by_context and locations', () => {
	const { c } = analyze('a { color: red; background: red }', {
		c: colors({ contexts: true, locations: true }),
	})
	const json = to_json(c)

	expect(json.unique).toEqual({ red: 2 })
	expect(json.locations!.red).toHaveLength(2)
	expect(json.by_context!.color!.unique).toEqual({ red: 1 })
	expect(json.by_context!.color!.locations).toEqual({
		red: [{ line: 1, column: 12, start_offset: 11, end_offset: 14 }],
	})
	expect(json.formats.unique).toEqual({ named: 2 })
	expectTypeOf(json.by_context!.color!.unique).toEqualTypeOf<Record<string, number>>()

	// Without `contexts` there is no `by_context`
	const without = to_json(analyze('a { color: red }', { c: colors() }).c)
	expect(without).not.toHaveProperty('by_context')
	expect(without).not.toHaveProperty('locations')
})
