import { create_counter } from '../engine/counter.ts'
import { get_declaration_weight } from './complexity.ts'
import { without_sequence } from './shared.ts'
import { define_collector } from '../engine/define-collector.ts'
import type { CollectorDef, CountOptions, CountResult, WithoutSequence } from '../engine/types.ts'

export type DeclarationsResult<O = CountOptions> = CountResult<string, WithoutSequence<O>> & {
	/** `in_keyframes`: ignored by browsers */
	importants: { total: number; in_keyframes: number }
	complexity: CountResult<number, WithoutSequence<O>>
	nesting: CountResult<number, O>
}

/** Every declaration, `!important` usage, complexity and nesting */
export function declarations<O extends CountOptions = {}>(
	options?: O,
): CollectorDef<DeclarationsResult<O>> {
	return define_collector<DeclarationsResult<O>>(function init() {
		const texts = create_counter(without_sequence(options))
		const complexity = create_counter<number>(without_sequence(options))
		const nesting = create_counter<number>(options)
		let importants = 0
		let importants_in_keyframes = 0

		return {
			declaration: {
				enter(node, ctx) {
					texts.add(node.text, node)
					nesting.add(Math.max(ctx.depth - 1, 0), node)

					if (ctx.is_important) {
						importants++
						if (ctx.atrule_stack.includes('keyframes')) {
							importants_in_keyframes++
						}
					}
					complexity.add(get_declaration_weight(ctx), node)
				},
			},
			result: () =>
				({
					...texts.result(),
					importants: { total: importants, in_keyframes: importants_in_keyframes },
					complexity: complexity.result(),
					nesting: nesting.result(),
				}) as DeclarationsResult<O>,
		}
	})
}
