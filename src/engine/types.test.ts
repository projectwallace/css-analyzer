import { test, expect, expectTypeOf } from 'vitest'
import type {
	CollectorDef,
	ContextCountOptions,
	ContextCountResult,
	CountOptions,
	CountResult,
	Location,
	ResultOf,
	WithContexts,
} from './types.ts'

type Plain = CountResult<string, {}>
type ByContext = { by_context: Map<string, Plain> }

test('WithContexts: by_context exists exactly when contexts is true', () => {
	expectTypeOf<WithContexts<Plain, { contexts: true }>>().toEqualTypeOf<Plain & ByContext>()
	expectTypeOf<WithContexts<Plain, { contexts: false }>>().toEqualTypeOf<Plain>()
	expectTypeOf<WithContexts<Plain, { contexts: undefined }>>().toEqualTypeOf<Plain>()
	expectTypeOf<WithContexts<Plain, {}>>().toEqualTypeOf<Plain>()
	expectTypeOf<WithContexts<Plain, { locations: true }>>().toEqualTypeOf<Plain>()
})

test('WithContexts: by_context is optional when contexts is only known to be a boolean', () => {
	type Result = WithContexts<Plain, { contexts: boolean }>
	expectTypeOf<Result>().toExtend<Plain>()
	expectTypeOf<Result>().toExtend<Partial<ByContext>>()
	expectTypeOf<Result['by_context']>().toEqualTypeOf<Map<string, Plain> | undefined>()
	expectTypeOf<WithContexts<Plain, ContextCountOptions>>().toExtend<Result>()
})

test('ResultOf maps every key of a collector map to the result of its collector', () => {
	type Map = {
		a: CollectorDef<CountResult>
		b: CollectorDef<number>
		c: CollectorDef<ContextCountResult<{ contexts: true }>>
	}
	expectTypeOf<ResultOf<Map>>().toEqualTypeOf<{
		a: CountResult
		b: number
		c: ContextCountResult<{ contexts: true }>
	}>()
	expectTypeOf<keyof ResultOf<Map>>().toEqualTypeOf<'a' | 'b' | 'c'>()
	expect(true).toBe(true)
})

test('CountResult: sequence and locations exist exactly when their option is true', () => {
	type Entry = { count: number }
	expectTypeOf<CountResult<string, {}>['unique']>().toEqualTypeOf<Map<string, Entry>>()
	expectTypeOf<CountResult<string, { locations: false }>['unique']>().toEqualTypeOf<
		Map<string, Entry>
	>()
	expectTypeOf<CountResult<string, { locations: true }>['unique']>().toEqualTypeOf<
		Map<string, { count: number; locations: Location[] }>
	>()
	expectTypeOf<CountResult<string, { locations: boolean }>['unique']>().toEqualTypeOf<
		Map<string, { count: number; locations?: Location[] }>
	>()

	expectTypeOf<CountResult<string, {}>>().not.toHaveProperty('sequence')
	expectTypeOf<CountResult<number, { sequence: true }>['sequence']>().toEqualTypeOf<number[]>()
	expectTypeOf<CountResult<number, { sequence: boolean }>['sequence']>().toEqualTypeOf<
		number[] | undefined
	>()

	// Without options, nothing is known: the fields are optional
	expectTypeOf<CountResult>().toEqualTypeOf<CountResult<string, CountOptions>>()
	expectTypeOf<CountResult['sequence']>().toEqualTypeOf<string[] | undefined>()
})
