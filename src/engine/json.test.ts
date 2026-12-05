import { test, expect, expectTypeOf } from 'vitest'
import { parse } from '@projectwallace/css-parser'
import { create_counter, create_context_counter } from './counter.ts'
import { to_json } from './json.ts'
import type { CountResult, Location } from './types.ts'

const at = parse('\n  a{}').first_child!
const loc = { line: 2, column: 3, start_offset: 3, end_offset: 6 }

test('a count becomes an object with the same numbers', () => {
	const counter = create_counter()
	counter.add('a', at)
	counter.add('a', at)
	counter.add('b', at)

	expect(to_json(counter.result())).toEqual({
		total: 3,
		total_unique: 2,
		uniqueness_ratio: 2 / 3,
		unique: { a: 2, b: 1 },
	})
})

test('an empty count', () => {
	expect(to_json(create_counter().result())).toEqual({
		total: 0,
		total_unique: 0,
		uniqueness_ratio: 0,
		unique: {},
	})
})

test('numbers are keys', () => {
	const counter = create_counter<number>({ sequence: true })
	counter.add(2, at)
	counter.add(10, at)
	counter.add(2, at)

	expect(to_json(counter.result())).toEqual({
		total: 3,
		total_unique: 2,
		uniqueness_ratio: 2 / 3,
		unique: { 2: 2, 10: 1 },
		sequence: [2, 10, 2],
	})
})

test('an item that is a name on Object.prototype is just an item', () => {
	const counter = create_counter()
	counter.add('__proto__', at)
	counter.add('constructor', at)

	const json = to_json(counter.result())
	expect(Object.keys(json.unique)).toEqual(['__proto__', 'constructor'])
	expect(JSON.parse(JSON.stringify(json))).toEqual(json)
})

test('entries with locations keep their locations', () => {
	const counter = create_counter({ locations: true })
	counter.add('a', at)
	counter.add('a', at)

	const json = to_json(counter.result() as CountResult<string, { locations: true }>)
	expect(json.unique).toEqual({ a: { count: 2, locations: [loc, loc] } })
	expectTypeOf(json.unique).toEqualTypeOf<
		Record<string, { count: number; locations: Location[] }>
	>()
})

test('by_context is an object of counts', () => {
	const counter = create_context_counter({ contexts: true })
	counter.add('red', 'color', at)
	counter.add('red', 'background', at)
	counter.add('blue', 'color', at)

	const json = to_json(counter.result())
	expect(json.by_context).toEqual({
		color: { total: 2, total_unique: 2, uniqueness_ratio: 1, unique: { red: 1, blue: 1 } },
		background: { total: 1, total_unique: 1, uniqueness_ratio: 1, unique: { red: 1 } },
	})
	expect(json.unique).toEqual({ red: 2, blue: 1 })
})

test('results next to a count are kept, arrays stay arrays', () => {
	const counter = create_counter()
	counter.add('a', at)
	const nested = create_counter<number>()
	nested.add(3, at)

	const json = to_json({
		...counter.result(),
		complexity: nested.result(),
		list: [{ name: 'x' }, { name: 'y' }],
		plain: { total: 1, deeper: { numbers: [1, 2] } },
	})
	expect(json).toEqual({
		total: 1,
		total_unique: 1,
		uniqueness_ratio: 1,
		unique: { a: 1 },
		complexity: { total: 1, total_unique: 1, uniqueness_ratio: 1, unique: { 3: 1 } },
		list: [{ name: 'x' }, { name: 'y' }],
		plain: { total: 1, deeper: { numbers: [1, 2] } },
	})
	expect(Array.isArray(json.list)).toBe(true)
})

test('the input is not changed', () => {
	const result = create_counter()
	result.add('a', at)
	const counted = result.result()
	to_json(counted)
	expect(counted.unique).toBeInstanceOf(Map)
	expect(counted.unique.get('a')).toEqual({ count: 1 })
})

test('the type follows the result', () => {
	const result = create_counter<number>({ sequence: true }).result() as CountResult<
		number,
		{ sequence: true }
	>
	const json = to_json(result)
	expectTypeOf(json.sequence).toEqualTypeOf<number[]>()
	expectTypeOf(json.unique).toEqualTypeOf<Record<string, number>>()
	expectTypeOf(json.uniqueness_ratio).toEqualTypeOf<number>()

	const plain = to_json(create_counter().result() as CountResult<string, {}>)
	expectTypeOf(plain).not.toHaveProperty('sequence')
})
