// oxlint-disable no-warning-comments -- the TODOs track css-parser shortcomings
// NOTICE
// BELOW IS A COPY OF BRAMUS/SPECIFICTY (MIT) AND CSSO's SPECIFICITY (MIT), TAILORED FOR PORJECT WALLACE'S CSS PARSER
// https://github.com/css/csso/blob/221c9a7145721362ae98ef0313cef4f60dbfa65a/lib/restructure/prepare/specificity.js#L30
// https://github.com/bramus/specificity/blob/e04fc05/src/core/calculate.js
// https://github.com/bramus/specificity/pull/45

import {
	ID_SELECTOR,
	ATTRIBUTE_SELECTOR,
	CLASS_SELECTOR,
	PSEUDO_CLASS_SELECTOR,
	PSEUDO_ELEMENT_SELECTOR,
	TYPE_SELECTOR,
	type CSSNode,
	type SelectorNode,
	type Selector,
	type SelectorList,
	is_selector_list,
	is_nth_of_selector,
	is_selector,
	is_combinator,
	str_equals,
	is_pseudo_class_selector,
	is_pseudo_element_selector,
} from '@projectwallace/css-parser'
import { parse_selector } from '@projectwallace/css-parser/parse-selector'
import { KeywordSet } from '../utils/collections/keyword-set.ts'

export type Specificity = [number, number, number]

/** Negative if `s1` is lower, positive if higher */
export function compare_specificity(s1: Specificity, s2: Specificity): number {
	if (s1[0] === s2[0]) {
		if (s1[1] === s2[1]) {
			return s1[2] - s2[2]
		}
		return s1[1] - s2[1]
	}
	return s1[0] - s2[0]
}

//  Shared result for an empty list: read it, never change it
const no_specificity: Specificity = [0, 0, 0]

export function max_specificity(list: readonly Specificity[]): Specificity {
	let highest = list[0] ?? no_specificity
	for (const specificity of list) {
		if (compare_specificity(specificity, highest) > 0) {
			highest = specificity
		}
	}
	return highest
}

// Pseudo-elements that may be written with a single colon
const legacy_pseudo_elements = new KeywordSet(['after', 'before', 'first-letter', 'first-line'])

// `:\69s(a)` is `:is(a)`: parse it again with the name decoded, so its argument is parsed as well
// TODO(css-parser): decode escapes in pseudo names when parsing, then remove this
function decode_pseudo(node: SelectorNode): SelectorNode {
	if (!is_pseudo_class_selector(node) && !is_pseudo_element_selector(node)) {
		return node
	}
	const name = node.name
	if (!name.includes('\\')) {
		return node
	}
	const decoded = name.replaceAll(
		/\\(?:([\da-f]{1,6})[ \t\n\f\r]?|(.))/gi,
		(_, hex, char) => char ?? String.fromCodePoint(Math.min(parseInt(hex, 16), 0xfffd)),
	)
	// Anything else can't be a name we know, and may not parse at all
	if (!/^[-\w]+$/.test(decoded)) {
		return node
	}
	const colons = is_pseudo_element_selector(node) ? '::' : ':'
	const source = colons + decoded + node.text.slice(colons.length + name.length)
	return parse_selector(source).first_child!
}

function has_pseudo_element(selector: Selector): boolean {
	let current: CSSNode | null = selector.first_child

	while (current) {
		const node = decode_pseudo(current as SelectorNode)

		if (is_pseudo_element_selector(node)) {
			return true
		}

		if (is_pseudo_class_selector(node)) {
			const name = node.name.toLowerCase()
			if (legacy_pseudo_elements.has(name)) {
				return true
			}
			// Only look into the arguments that don't drop pseudo-elements themselves
			let list: CSSNode | null = node.first_child
			if (list && is_nth_of_selector(list)) {
				list = list.selector
			} else if (name !== 'not' && name !== 'has') {
				list = null
			}
			if (list && is_selector_list(list)) {
				let found = false
				list.for_each(function (item) {
					found ||= has_pseudo_element(item)
				})
				if (found) {
					return true
				}
			}
		}

		current = current.next_sibling
	}

	return false
}

function argument_specificity(node: CSSNode): Specificity {
	const child_selector = node.first_child?.first_child
	if (child_selector && is_selector(child_selector)) {
		// Only the parts before the first combinator count
		return parts_specificity(child_selector.first_child, true)
	}
	return [0, 0, 0]
}

//  Specificity of the parts from `first` on; with `until_combinator`, only the compound selector before the first combinator
function parts_specificity(first: SelectorNode | null, until_combinator = false): Specificity {
	// https://www.w3.org/TR/selectors-4/#specificity-rules
	let a = 0 /* ID Selectors */
	let b = 0 /* Class selectors, Attributes selectors, and Pseudo-classes */
	let c = 0 /* Type selectors and Pseudo-elements */
	function add([x, y, z]: Specificity) {
		a += x
		b += y
		c += z
	}

	// Iterate through all parts of the selector (children of NODE_SELECTOR)
	let current = first

	while (current && !(until_combinator && is_combinator(current))) {
		const node = decode_pseudo(current)

		switch (node.type) {
			case ID_SELECTOR:
				a += 1
				break

			case ATTRIBUTE_SELECTOR:
			case CLASS_SELECTOR:
				b += 1
				break

			case PSEUDO_CLASS_SELECTOR:
				switch (node.name.toLowerCase()) {
					// "The specificity of a :where() pseudo-class is replaced by zero."
					case 'where': {
						// Noop :)
						break
					}

					case '-webkit-any':
					case 'any': {
						if (node.first_child) {
							b += 1
						}
						break
					}

					// "The specificity of an :is(), :not(), or :has() pseudo-class is replaced by the specificity of the most specific complex selector in its selector list argument."
					case '-moz-any':
					case 'is':
					case 'matches':
					case 'not':
					case 'has': {
						if (node.has_children) {
							// The first child should be a NODE_SELECTOR_LIST
							const child_selector_list = node.first_child
							if (child_selector_list && is_selector_list(child_selector_list)) {
								// Calculate Specificity for all selectors in the list and get max
								// `:is()` takes a forgiving list, which drops selectors with pseudo-elements
								const max1 = list_specificity(child_selector_list, str_equals('is', node.name))

								add(max1)
							}
						}

						break
					}

					// "The specificity of an :nth-child() or :nth-last-child() selector is the specificity of the pseudo class itself (counting as one pseudo-class selector) plus the specificity of the most specific complex selector in its selector list argument"
					case 'nth-child':
					case 'nth-last-child': {
						b += 1

						// Get NODE_SELECTOR_NTH_OF which contains the "of" selector list
						const nth_of = node.first_child
						if (nth_of && is_nth_of_selector(nth_of) && nth_of.selector) {
							// Use the convenience property to access the selector list directly
							const max2 = list_specificity(nth_of.selector)

							add(max2)
						}
						break
					}
					// "The specificity of :host is that of a pseudo-class. The specificity of :host() is that of a pseudo-class, plus the specificity of its argument."
					// "The specificity of :host-context() is that of a pseudo-class, plus the specificity of its argument."
					case 'host-context':
					case 'host': {
						b += 1

						add(argument_specificity(node))
						break
					}
					// Improper use of Pseudo-Class Selectors instead of a Pseudo-Element
					// @ref https://developer.mozilla.org/en-US/docs/Web/CSS/Pseudo-elements#index
					case 'after':
					case 'before':
					case 'first-letter':
					case 'first-line': {
						c += 1
						break
					}

					default: {
						b += 1
						break
					}
				}
				break

			case PSEUDO_ELEMENT_SELECTOR:
				switch (node.name.toLowerCase()) {
					// "The specificity of ::slotted() is that of a pseudo-element, plus the specificity of its argument."
					case 'slotted': {
						c += 1

						add(argument_specificity(node))
						break
					}

					// "The specificity of ::cue() and ::cue-region() is that of a pseudo-element, plus the specificity of its argument."
					case 'cue':
					case 'cue-region': {
						c += 1

						const list = node.first_child
						if (list && is_selector_list(list)) {
							add(list_specificity(list))
						}
						break
					}

					// Without an argument, or with `*`, these are zero. Otherwise they count as a type selector.
					// TODO(css-parser): a comment in the argument adds a bogus `)` identifier, so `::highlight(/**/)` counts
					case 'highlight':
					case 'view-transition-group':
					case 'view-transition-group-children':
					case 'view-transition-image-pair':
					case 'view-transition-old':
					case 'view-transition-new': {
						const argument = node.first_child
						if (argument && argument.text !== '*') {
							c += 1
						}
						break
					}

					default: {
						c += 1
						break
					}
				}
				break

			// The universal selector is a node type of its own and counts for nothing
			case TYPE_SELECTOR:
				c += 1
				break

			default: {
				// NOOP
				break
			}
		}

		current = current.next_sibling as SelectorNode
	}

	return [a, b, c]
}

// TODO(css-parser): `parse_selector()` returns `null` for blank or invalid input, despite its type
export function get_specificity(selector: Selector): Specificity {
	return parts_specificity(selector.first_child)
}

// The most specific selector of a list, like the argument of `:is()`
// TODO(css-parser): forgiving lists stop at the first invalid selector: `:is(..a, .b)` loses `.b`
function list_specificity(list: SelectorList, without_pseudo_elements = false): Specificity {
	const specificities: Specificity[] = []
	list.for_each(function (selector) {
		if (!without_pseudo_elements || !has_pseudo_element(selector)) {
			specificities.push(get_specificity(selector))
		}
	})
	return max_specificity(specificities)
}
