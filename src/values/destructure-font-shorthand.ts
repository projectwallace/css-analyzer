import type { CSSNode, Value } from '@projectwallace/css-parser'
import {
	is_dimension,
	is_function,
	is_identifier,
	is_operator,
	is_string,
} from '@projectwallace/css-parser'
import { KeywordSet } from '../utils/collections/keyword-set.ts'
import { type Match, to_match } from '../utils/location.ts'
import { keywords } from './values.ts'

export const system_fonts: KeywordSet = new KeywordSet([
	'caption',
	'icon',
	'menu',
	'message-box',
	'small-caption',
	'status-bar',
])

//  Keyword values for <absolute-size> and <relative-size>
const size_keywords = new KeywordSet([
	'xx-small',
	'x-small',
	'small',
	'medium',
	'large',
	'x-large',
	'xx-large',
	'xxx-large',
	'smaller',
	'larger',
])

// Identifier keywords that appear before font-size in the font shorthand:
// font-style, font-variant, font-weight (keyword form), font-stretch, and "normal"
const pre_size_keywords = new KeywordSet([
	// font-style
	'italic',
	'oblique',
	// font-variant
	'small-caps',
	// font-weight (keyword)
	'bold',
	'bolder',
	'lighter',
	// font-stretch
	'ultra-condensed',
	'extra-condensed',
	'condensed',
	'semi-condensed',
	'semi-expanded',
	'expanded',
	'extra-expanded',
	'ultra-expanded',
	// catches normal for any of font-style/variant/weight/stretch
	'normal',
])

const slash_char = 47 // '/'.charCodeAt(0)

export type FontShorthand = {
	font_size?: Match
	line_height?: Match
	font_family?: Match | null
	keywords: Match[]
}

// Grammar:
//   font: [<font-style> || <font-variant> || <font-weight> || <font-stretch>]?
//         <font-size>[/<line-height>]? <font-family>
//
// System fonts (caption, icon, menu, ...) are not handled: check system_fonts first.
/** Split a `font` shorthand into size, line height, family and keywords */
export function destructure_font_shorthand(input: Value): FontShorthand | null {
	const value = input
	const found_keywords: Match[] = []
	if (!value.has_children) {
		return null
	}

	// A lone var() could stand for the entire property — can't decompose it.
	if (value.child_count === 1 && is_function(value.first_child)) {
		return null
	}

	// Report global keywords (inherit, initial, …) that appear anywhere in the value.
	value.for_each((child) => {
		if (is_identifier(child) && keywords.has(child.name)) {
			found_keywords.push(to_match(child))
		}
	})

	let font_size: Match | undefined
	let line_height: Match | undefined
	// First child node that belongs to font-family (null = none found)
	let font_family_first = null as CSSNode | null

	// -----------------------------------------------------------------
	// Step 1: look for the "/" that separates font-size from line-height
	// -----------------------------------------------------------------
	// `as` because TS does not see assignments made in the callbacks
	let slash_node = undefined as CSSNode | undefined
	let before_slash = undefined as CSSNode | undefined
	value.some((child) => {
		if (is_operator(child) && child.text.charCodeAt(0) === slash_char) {
			slash_node = child
			return true
		}
		before_slash = child
		return false
	})

	if (slash_node) {
		// The node immediately before "/" is font-size.
		// The node immediately after "/" is line-height.
		// Everything after line-height is font-family.
		if (before_slash) {
			font_size = to_match(before_slash)
		}
		const after_slash = slash_node.next_sibling
		if (after_slash) {
			line_height = to_match(after_slash)
			font_family_first = after_slash.next_sibling
		}
	} else {
		// -----------------------------------------------------------------
		// Step 2: no slash — scan left-to-right to locate font-size.
		//
		// Pre-font-size tokens to skip:
		//   • IDENTIFIER matching pre_size_keywords (bold, italic, condensed, …)
		//   • IDENTIFIER matching global keywords (inherit, initial, …)
		//   • NUMBER (font-weight like 400, 700)
		//
		// Font-size tokens that end the pre-font-size section:
		//   • DIMENSION  (e.g. 16px, 1.2em)
		//   • IDENTIFIER in size_keywords (small, large, medium, …)
		//   • FUNCTION   (calc(), var(), …)
		//
		// Anything else signals we've reached font-family without a
		// recognised font-size (invalid CSS, handled gracefully).
		// -----------------------------------------------------------------
		value.some((child) => {
			if (is_dimension(child) || is_function(child)) {
				font_size = to_match(child)
				font_family_first = child.next_sibling
				return true
			}

			if (is_identifier(child)) {
				const name = child.name
				if (size_keywords.has(name)) {
					font_size = to_match(child)
					font_family_first = child.next_sibling
					return true
				}
				if (pre_size_keywords.has(name) || keywords.has(name)) {
					return false
				}
				// Unrecognised identifier: treat as start of font-family.
				font_family_first = child
				return true
			}

			if (is_string(child)) {
				// Quoted name: must be font-family, no font-size found.
				font_family_first = child
				return true
			}

			// NUMBER or anything else: skip (e.g. numeric font-weight).
			return false
		})
	}

	// -----------------------------------------------------------------
	// Step 3: extract font-family as a raw substring of the value text.
	// -----------------------------------------------------------------
	let font_family: Match | null = null
	if (font_family_first) {
		const first = font_family_first
		// reduce() without an initial value ends on the last child
		const last = value.reduce((_, child) => child)
		font_family = {
			value: value.text.substring(first.start - value.start, last.end - value.start),
			line: first.line,
			column: first.column,
			start_offset: first.start,
			end_offset: last.end,
		}
	}

	return { font_size, line_height, font_family, keywords: found_keywords }
}
