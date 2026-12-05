import { analyze } from '../engine/analyzer.ts'
import type {
	CollectorDef,
	ContextCountResult,
	CountOptions,
	CountResult,
	ResultOf,
} from '../engine/types.ts'
import type {
	AtrulesResult,
	ColorsResult,
	DeclarationsResult,
	PropertiesResult,
	RulesResult,
	SelectorsResult,
	SpecificityResult,
	StylesheetResult,
} from '../collectors/index.ts'
import {
	animation_names,
	atrules,
	border_radiuses,
	box_shadows,
	colors,
	declarations,
	displays,
	durations,
	font_families,
	font_sizes,
	gradients,
	keywords,
	line_heights,
	properties,
	resets,
	rules,
	selectors,
	specificity,
	stylesheet,
	text_shadows,
	timing_functions,
	units,
	value_browserhacks,
	value_complexity,
	value_prefixes,
	z_indexes,
} from '../collectors/index.ts'

export type AllOptions = Pick<CountOptions, 'locations'>

// The only option the presets pass on
type Locations<O> = Pick<O, 'locations' & keyof O>
type WithContext<O> = { contexts: true } & Locations<O>

export type AllCollectors<O extends AllOptions = AllOptions> = {
	stylesheet: CollectorDef<StylesheetResult<Locations<O>>>
	atrules: CollectorDef<AtrulesResult<Locations<O>>>
	rules: CollectorDef<RulesResult<Locations<O>>>
	selectors: CollectorDef<SelectorsResult<Locations<O>>>
	specificity: CollectorDef<SpecificityResult<Locations<O>>>
	declarations: CollectorDef<DeclarationsResult<Locations<O>>>
	properties: CollectorDef<PropertiesResult<Locations<O>>>
	colors: CollectorDef<ColorsResult<WithContext<O>>>
	font_sizes: CollectorDef<CountResult<string, Locations<O>>>
	font_families: CollectorDef<CountResult<string, Locations<O>>>
	line_heights: CollectorDef<CountResult<string, Locations<O>>>
	gradients: CollectorDef<CountResult<string, Locations<O>>>
	box_shadows: CollectorDef<CountResult<string, Locations<O>>>
	border_radiuses: CollectorDef<ContextCountResult<WithContext<O>>>
	durations: CollectorDef<CountResult<string, Locations<O>>>
	timing_functions: CollectorDef<CountResult<string, Locations<O>>>
	text_shadows: CollectorDef<CountResult<string, Locations<O>>>
	z_indexes: CollectorDef<CountResult<string, Locations<O>>>
	displays: CollectorDef<CountResult<string, Locations<O>>>
	animation_names: CollectorDef<CountResult<string, Locations<O>>>
	value_prefixes: CollectorDef<CountResult<string, Locations<O>>>
	value_browserhacks: CollectorDef<CountResult<string, Locations<O>>>
	units: CollectorDef<ContextCountResult<WithContext<O>>>
	value_complexity: CollectorDef<CountResult<number, Locations<O>>>
	keywords: CollectorDef<CountResult<string, Locations<O>>>
	resets: CollectorDef<CountResult<string, Locations<O>>>
}

/** Every collector, with per-property counts */
export function all_collectors<O extends AllOptions = {}>(options?: O): AllCollectors<O> {
	const locations = options?.locations
	return {
		stylesheet: stylesheet({ locations }),
		atrules: atrules({ locations }),
		rules: rules({ locations }),
		selectors: selectors({ locations }),
		specificity: specificity({ locations }),
		declarations: declarations({ locations }),
		properties: properties({ locations }),
		colors: colors({ contexts: true, locations }),
		font_sizes: font_sizes({ locations }),
		font_families: font_families({ locations }),
		line_heights: line_heights({ locations }),
		gradients: gradients({ locations }),
		box_shadows: box_shadows({ locations }),
		border_radiuses: border_radiuses({ contexts: true, locations }),
		durations: durations({ locations }),
		timing_functions: timing_functions({ locations }),
		text_shadows: text_shadows({ locations }),
		z_indexes: z_indexes({ locations }),
		displays: displays({ locations }),
		animation_names: animation_names({ locations }),
		value_prefixes: value_prefixes({ locations }),
		value_browserhacks: value_browserhacks({ locations }),
		units: units({ contexts: true, locations }),
		value_complexity: value_complexity({ locations }),
		keywords: keywords({ locations }),
		resets: resets({ locations }),
		// The collectors take `locations` as a plain boolean, the types follow the option that was passed
	} as unknown as AllCollectors<O>
}

export type AllResult<O extends AllOptions = AllOptions> = ResultOf<AllCollectors<O>>

export function analyze_all<O extends AllOptions = {}>(input: string, options?: O): AllResult<O> {
	return analyze(input, all_collectors(options))
}
