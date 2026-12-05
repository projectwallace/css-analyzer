import { analyze } from '../engine/analyzer.ts'
import type {
	CollectorDef,
	ContextCountResult,
	CountOptions,
	CountResult,
	ResultOf,
} from '../engine/types.ts'
import {
	border_radiuses,
	box_shadows,
	colors,
	durations,
	font_families,
	font_sizes,
	gradients,
	line_heights,
	text_shadows,
	timing_functions,
	units,
} from '../collectors/index.ts'
import type { ColorsResult } from '../collectors/colors.ts'

export type DesignTokensOptions = Pick<CountOptions, 'locations'>

// The only option the presets pass on
type Locations<O> = Pick<O, 'locations' & keyof O>
type WithContext<O> = { contexts: true } & Locations<O>

export type DesignTokensCollectors<O extends DesignTokensOptions = DesignTokensOptions> = {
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
	units: CollectorDef<ContextCountResult<WithContext<O>>>
}

export type DesignTokens<O extends DesignTokensOptions = DesignTokensOptions> = ResultOf<
	DesignTokensCollectors<O>
>

/** The collectors for design tokens; spread it to add or replace one */
export function design_tokens_collectors<O extends DesignTokensOptions = {}>(
	options?: O,
): DesignTokensCollectors<O> {
	const locations = options?.locations
	return {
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
		units: units({ contexts: true, locations }),
		// The collectors take `locations` as a plain boolean, the types follow the option that was passed
	} as unknown as DesignTokensCollectors<O>
}

export function analyze_design_tokens<O extends DesignTokensOptions = {}>(
	input: string,
	options?: O,
): DesignTokens<O> {
	return analyze(input, design_tokens_collectors(options))
}
