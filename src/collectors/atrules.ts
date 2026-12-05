import {
	type Atrule,
	type CSSNode,
	type MediaFeature,
	SKIP,
	is_atrule_prelude,
	is_custom,
	is_declaration,
	is_function,
	is_identifier,
	is_media_feature,
	str_equals,
	walk,
	FUNCTION,
	property_basename,
} from '@projectwallace/css-parser'
import { DefinedUsed, type DefinedUsedResult } from '../utils/collections/defined-used.ts'
import { create_counter } from '../engine/counter.ts'
import { to_location } from '../utils/location.ts'
import { define_collector } from '../engine/define-collector.ts'
import type {
	CollectorDef,
	Location,
	CountOptions,
	CountResult,
	WithLocations,
	WithoutSequence,
} from '../engine/types.ts'
import {
	get_container_query_name,
	get_media_browserhacks,
	get_supports_browserhacks,
} from '../atrules/atrules.ts'
import { get_keyframes_name, get_layer_names } from '../atrules/names.ts'
import { keywords } from '../values/values.ts'
import { get_atrule_weight } from './complexity.ts'
import { without_sequence } from './shared.ts'
import { get_list_items } from '../extract/shared.ts'
import { get_used_animation_names, get_first_identifier } from './value-helpers.ts'

//  Media features (`(min-width: 40em)`) anywhere in an at-rule prelude
function find_media_features(prelude: CSSNode | null | undefined): MediaFeature[] {
	const found: MediaFeature[] = []
	if (!prelude) {
		return found
	}
	walk(prelude, function (child) {
		if (is_media_feature(child)) {
			found.push(child)
			return SKIP
		}
	})
	return found
}

//  `property: value` descriptors inside an at-rule block (e.g. `@font-face`)
function get_descriptors(block: Atrule['block']): Record<string, string> {
	const descriptors: Record<string, string> = Object.create(null)
	block?.for_each(function (child) {
		if (is_declaration(child) && child.value) {
			descriptors[child.property] = child.value.text
		}
	})
	return descriptors
}

//  `supports(...)` and `layer(...)` in an `@import` prelude
function get_import_functions(prelude: CSSNode | null | undefined) {
	const found: { name: 'supports' | 'layer'; value: string; node: CSSNode }[] = []
	if (!prelude || !is_atrule_prelude(prelude) || !prelude.has_children) {
		return found
	}
	prelude.for_each(function (child) {
		if (!is_function(child) || !child.value) {
			return
		}
		const name = child.name
		if (str_equals('supports', name)) {
			found.push({ name: 'supports', value: child.value, node: child })
		} else if (str_equals('layer', name)) {
			found.push({ name: 'layer', value: child.value, node: child })
		}
	})
	return found
}

export type AtrulesResult<O = CountOptions> = CountResult<string, WithoutSequence<O>> & {
	font_faces: { total: number; items: Record<string, string>[] } & WithLocations<O>
	imports: CountResult<string, WithoutSequence<O>>
	/** `features` are the media features (`min-width`) */
	media: CountResult<string, WithoutSequence<O>> & {
		browserhacks: CountResult<string, WithoutSequence<O>>
		features: CountResult<string, WithoutSequence<O>>
	}
	charsets: CountResult<string, WithoutSequence<O>>
	supports: CountResult<string, WithoutSequence<O>> & {
		browserhacks: CountResult<string, WithoutSequence<O>>
	}
	/** Defined by `@keyframes`, used by `animation` and `animation-name` */
	keyframes: CountResult<string, WithoutSequence<O>> &
		DefinedUsedResult & {
			prefixed: CountResult<string, WithoutSequence<O>>
		}
	/** `names` are defined by `container-name`, used by `@container` */
	containers: CountResult<string, WithoutSequence<O>> & {
		names: CountResult<string, WithoutSequence<O>> & DefinedUsedResult
	}
	layers: CountResult<string, WithoutSequence<O>> & DefinedUsedResult
	properties: CountResult<string, WithoutSequence<O>> & DefinedUsedResult
	functions: CountResult<string, WithoutSequence<O>>
	scopes: CountResult<string, WithoutSequence<O>>
	complexity: CountResult<number, WithoutSequence<O>>
	nesting: CountResult<number, O>
}

const container_properties = new Set(['container-name', 'container'])
const animation_properties = new Set(['animation', 'animation-name'])

/** Every at-rule by name, with a breakdown per kind */
export function atrules<O extends CountOptions = {}>(options?: O): CollectorDef<AtrulesResult<O>> {
	return define_collector<AtrulesResult<O>>(function init() {
		const names = create_counter(without_sequence(options))
		const imports = create_counter(without_sequence(options))
		const medias = create_counter(without_sequence(options))
		const media_browserhacks = create_counter(without_sequence(options))
		const media_features = create_counter(without_sequence(options))
		const charsets = create_counter(without_sequence(options))
		const supports = create_counter(without_sequence(options))
		const supports_browserhacks = create_counter(without_sequence(options))
		const keyframes = create_counter(without_sequence(options))
		const prefixed_keyframes = create_counter(without_sequence(options))
		const containers = create_counter(without_sequence(options))
		const container_names = create_counter(without_sequence(options))
		const layers = create_counter(without_sequence(options))
		const registered = create_counter(without_sequence(options))
		const functions = create_counter(without_sequence(options))
		const scopes = create_counter(without_sequence(options))
		const complexity = create_counter<number>(without_sequence(options))
		const nesting = create_counter<number>(options)
		const keyframes_tracking = new DefinedUsed()
		const container_tracking = new DefinedUsed()
		const layer_tracking = new DefinedUsed()
		const property_tracking = new DefinedUsed()
		const font_faces: { total: number; items: Record<string, string>[]; locations?: Location[] } = {
			total: 0,
			items: [],
		}
		if (options?.locations) {
			font_faces.locations = []
		}

		return {
			parse: { values: true, atrule_preludes: true },
			atrule(node, ctx) {
				const raw_name = node.name
				const name = property_basename(raw_name)
				const prelude = node.has_prelude ? node.prelude : undefined
				// The utilities read a parsed prelude; `atrule_preludes: true` above makes sure it is one
				const parsed = prelude && is_atrule_prelude(prelude) ? prelude : undefined
				const prelude_text = prelude?.text
				const block = node.block
				names.add(name, node)
				nesting.add(ctx.depth, node)

				for (const feature of find_media_features(prelude)) {
					media_features.add(feature.property.toLowerCase(), feature)
				}

				if (name === 'font-face') {
					font_faces.total++
					font_faces.items.push({ ...get_descriptors(block) })
					font_faces.locations?.push(to_location(node))
				}

				if (prelude_text === undefined) {
					if (name === 'layer') {
						// @layer without a prelude is anonymous
						layers.add('<anonymous>', node)
					}
					const weight = get_atrule_weight(node, name, false, 0)
					if (weight > 0) {
						complexity.add(weight, node)
					}
					return
				}

				let hacks = 0
				if (name === 'media') {
					medias.add(prelude_text, node)
					for (const hack of parsed ? get_media_browserhacks(parsed) : []) {
						media_browserhacks.add(hack.hack, node)
						hacks++
					}
				} else if (name === 'supports') {
					supports.add(prelude_text, node)
					for (const hack of parsed ? get_supports_browserhacks(parsed) : []) {
						supports_browserhacks.add(hack.hack, node)
						hacks++
					}
				} else if (name.endsWith('keyframes')) {
					const keyframes_name = (prelude && get_keyframes_name(prelude)?.name) || ''
					keyframes.add(keyframes_name, node)
					keyframes_tracking.define(keyframes_name)
					if (node.is_vendor_prefixed) {
						prefixed_keyframes.add(`@${raw_name.toLowerCase()} ${prelude_text}`, node)
					}
				} else if (name === 'layer') {
					for (const { value: layer } of parsed ? get_layer_names(parsed) : []) {
						layers.add(layer, node)
						// `@layer name { }` places CSS into a layer (use); `@layer a, b;` orders layers (define)
						if (block) {
							layer_tracking.use(layer)
						} else {
							layer_tracking.define(layer)
						}
					}
				} else if (name === 'import') {
					imports.add(prelude_text, node)
					for (const item of get_import_functions(prelude)) {
						if (item.name === 'supports') {
							supports.add(item.value, item.node)
						} else {
							// layer() can be empty
							layers.add(item.value, item.node)
							layer_tracking.use(item.value)
						}
					}
				} else if (name === 'container') {
					containers.add(prelude_text, node)
					const container_match = parsed ? get_container_query_name(parsed) : null
					const container_name = container_match?.value ?? null
					if (container_name !== null) {
						container_names.add(container_name, node)
						container_tracking.use(container_name)
					}
				} else if (name === 'property') {
					registered.add(prelude_text, node)
					property_tracking.define(prelude_text)
				} else if (name === 'function') {
					const end = prelude_text.indexOf('(')
					functions.add((end === -1 ? prelude_text : prelude_text.slice(0, end)).trim(), node)
				} else if (name === 'charset') {
					charsets.add(prelude_text.toLowerCase(), node)
				} else if (name === 'scope') {
					scopes.add(prelude_text, node)
				}

				complexity.add(get_atrule_weight(node, name, true, hacks), node)
			},
			declaration: {
				properties: container_properties.union(animation_properties),
				enter(_node, ctx) {
					const value = ctx.value
					if (ctx.clean_value_text === undefined || !value) {
						return
					}
					const property = ctx.property
					if (property === 'container-name') {
						for (const item of get_list_items(value)) {
							if (!is_identifier(item)) {
								continue
							}
							const text = item.text
							if (!keywords.has(text)) {
								container_names.add(text, item)
								container_tracking.define(text)
							}
						}
					} else if (property === 'container') {
						// The first identifier in the `container` shorthand is the container name
						// Example: container: my-layout / inline-size;
						const first = get_first_identifier(value)
						if (first !== undefined) {
							container_names.add(first, value)
							if (!keywords.has(first)) {
								container_tracking.define(first)
							}
						}
					} else {
						for (const animation_name of get_used_animation_names(ctx)) {
							keyframes_tracking.use(animation_name)
						}
					}
				},
			},
			value: {
				types: [FUNCTION],
				enter(node) {
					// var(--x) is a use of a registered custom property
					if (!is_function(node) || !str_equals('var', node.name)) {
						return
					}
					const first = get_first_identifier(node)
					if (first !== undefined && is_custom(first)) {
						property_tracking.use(first)
					}
				},
			},
			result: () =>
				({
					...names.result(),
					font_faces: {
						total: font_faces.total,
						items: font_faces.items.slice(),
						locations: font_faces.locations?.slice(),
					},
					imports: imports.result(),
					media: {
						...medias.result(),
						browserhacks: media_browserhacks.result(),
						features: media_features.result(),
					},
					charsets: charsets.result(),
					supports: { ...supports.result(), browserhacks: supports_browserhacks.result() },
					keyframes: {
						...keyframes.result(),
						...keyframes_tracking.analyze(),
						prefixed: prefixed_keyframes.result(),
					},
					containers: {
						...containers.result(),
						names: { ...container_names.result(), ...container_tracking.analyze() },
					},
					layers: { ...layers.result(), ...layer_tracking.analyze() },
					properties: { ...registered.result(), ...property_tracking.analyze() },
					functions: functions.result(),
					scopes: scopes.result(),
					complexity: complexity.result(),
					nesting: nesting.result(),
				}) as unknown as AtrulesResult<O>,
		}
	})
}
