import { is_declaration, is_selector, is_selector_list } from '@projectwallace/css-parser'
import { create_counter } from '../engine/counter.ts'
import { define_collector } from '../engine/define-collector.ts'
import type { CollectorDef, CountOptions, CountResult } from '../engine/types.ts'

export type RulesResult<O = CountOptions> = {
	total: number
	empty: number
	sizes: CountResult<number, O>
	nesting: CountResult<number, O>
	selectors: CountResult<number, O>
	declarations: CountResult<number, O>
}

/** Rules (keyframe steps are not rules) */
export function rules<O extends CountOptions = {}>(options?: O): CollectorDef<RulesResult<O>> {
	return define_collector<RulesResult<O>>(function init() {
		const sizes = create_counter<number>(options)
		const nesting = create_counter<number>(options)
		const selectors = create_counter<number>(options)
		const declarations = create_counter<number>(options)
		let total = 0
		let empty = 0

		return {
			parse: { selectors: true },
			rule(node, ctx) {
				if (ctx.atrule_stack.includes('keyframes')) {
					return
				}
				total++
				const block = node.block
				if (block?.is_empty) {
					empty++
				}

				// Selectors are only found when selectors are parsed
				let selector_count = 0
				const prelude = node.prelude
				if (prelude && is_selector_list(prelude)) {
					prelude.for_each(function (selector) {
						if (is_selector(selector)) {
							selector_count++
						}
					})
				}
				let declaration_count = 0
				block?.for_each(function (child) {
					if (is_declaration(child)) {
						declaration_count++
					}
				})

				sizes.add(selector_count + declaration_count, node)
				nesting.add(ctx.depth, node)
				selectors.add(selector_count, node)
				declarations.add(declaration_count, node)
			},
			result: () =>
				({
					total,
					empty,
					sizes: sizes.result(),
					nesting: nesting.result(),
					selectors: selectors.result(),
					declarations: declarations.result(),
				}) as RulesResult<O>,
		}
	})
}
