import type {
	Atrule,
	CSSNode,
	Declaration,
	Rule,
	Selector,
	StyleSheet,
	Value,
} from '@projectwallace/css-parser'
import type { Location, Match } from '../utils/location.ts'
import type { FontShorthand } from '../values/destructure-font-shorthand.ts'

export type { CSSNode }

export type { Location, Match }

/** Which sub-parsers should be enabled */
export type ParseOptions = {
	selectors: boolean
	values: boolean
	atrule_preludes: boolean
}

// `true` is on, `false`, `undefined` and a missing key are off, and a plain `boolean` is maybe
type Flag<O, K extends string> = K extends keyof O
	? [O[K]] extends [true]
		? 'on'
		: [O[K]] extends [false | undefined]
			? 'off'
			: 'maybe'
	: 'off'

type Field<K extends string, V, F> = F extends 'on'
	? { [P in K]: V }
	: F extends 'maybe'
		? { [P in K]?: V }
		: {}

type Flat<T> = { [K in keyof T]: T[K] }

/** `locations` exists when the `locations` option is `true` */
export type CountEntry<O = CountOptions> = Flat<
	{ count: number } & Field<'locations', Location[], Flag<O, 'locations'>>
>

export type CountMap<T extends CountItem = string, O = CountOptions> = Map<T, CountEntry<O>>

/** Text or numbers, never both */
export type CountItem = string | number

/** `sequence` exists when the `sequence` option is `true`, and `locations` on every entry when `locations` is */
export type CountResult<T extends CountItem = string, O = CountOptions> = Flat<
	{
		total: number
		total_unique: number
		unique: CountMap<T, O>
	} & Field<'sequence', T[], Flag<O, 'sequence'>>
>

/** For counters that ignore `sequence` */
export type WithoutSequence<O> = Omit<O, 'sequence'>

/** `locations` exists when the `locations` option is `true` */
export type WithLocations<O> = Field<'locations', Location[], Flag<O, 'locations'>>

type ByContext<O> = { by_context: Map<string, CountResult<string, WithoutSequence<O>>> }

export type ContextCountResult<O = CountOptions> = CountResult<string, WithoutSequence<O>> &
	ByContext<O>

/** `by_context` exists when `contexts` is `true` */
export type WithContexts<R, O extends ContextCountOptions> =
	Flag<O, 'contexts'> extends 'on'
		? R & ByContext<O>
		: Flag<O, 'contexts'> extends 'off'
			? R
			: R & Partial<ByContext<O>>

export type CountOptions = {
	locations?: boolean
	sequence?: boolean
}

export type ContextCountOptions = CountOptions & {
	/** Also count per context (e.g. per property) in `by_context` */
	contexts?: boolean
	/** `normalized` (default) or `as_written` */
	property?: 'normalized' | 'as_written'
}

export type Context = {
	readonly depth: number
	/** Lowercased, unprefixed, outermost first */
	readonly atrule_stack: readonly string[]
}

export type StylesheetContext = Context & {
	readonly css: string
}

export type DeclarationContext = Context & {
	/** Lowercased, without vendor prefix or hack character */
	readonly property: string
	readonly raw_property: string
	readonly is_custom: boolean
	readonly is_important: boolean
	readonly is_browserhack: boolean
	readonly is_vendor_prefixed: boolean
	readonly value_text: string
	/** `undefined` when values are not parsed */
	readonly value: Value | undefined
	/** Without a trailing IE hack; `undefined` for global keywords */
	readonly clean_value_text: string | undefined
	/** `null` for other properties, system fonts and keywords */
	readonly font_shorthand: FontShorthand | null
}

type DeclarationHandler = (node: Declaration, ctx: DeclarationContext) => void

/** The `ctx` is shared: never store it or a node */
export type CollectorInstance<T> = {
	parse?: Partial<ParseOptions>
	stylesheet?: (node: StyleSheet, ctx: StylesheetContext) => void
	rule?: (node: Rule, ctx: Context) => void
	atrule?: (node: Atrule, ctx: Context) => void
	/** Style rule selectors only; no `ctx` */
	selector?: (node: Selector) => void
	declaration?: {
		/** Normalized names; other declarations are skipped */
		properties?: ReadonlySet<string>
		enter: DeclarationHandler
	}
	value?: {
		types: readonly number[]
		properties?: ReadonlySet<string>
		enter: (node: CSSNode, ctx: DeclarationContext) => void
	}
	comment?: (loc: Location) => void
	/** Can be called repeatedly */
	result(): T
}

export type CollectorDef<T> = {
	create(): CollectorInstance<T>
}

// oxlint-disable-next-line no-explicit-any
type AnyCollectorDef = CollectorDef<any>
export type CollectorMap = Record<string, AnyCollectorDef>

export type ResultOf<C extends CollectorMap> = {
	[K in keyof C]: C[K] extends CollectorDef<infer T> ? T : never
}
