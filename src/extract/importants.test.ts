import { test, expect } from 'vitest'
import { parse_declaration } from '@projectwallace/css-parser/parse-declaration'
import { extract_importants } from './index.ts'

test.each([
	['color: red !important', '!important', false],
	['color: red !IMPORTANT', '!IMPORTANT', false],
	['color: red ! important', '! important', false],
	['color: red !ie', '!ie', true],
	['color: red !IE', '!IE', true],
	['color: red!nospace', '!nospace', true],
	['color: red !test', '!test', true],
])('extract_importants("%s")', (css, value, ie) => {
	const [match] = extract_importants(parse_declaration(css))
	expect(match).toMatchObject({
		value,
		text: value,
		ie,
		line: 1,
		start_offset: css.lastIndexOf(value),
		end_offset: css.lastIndexOf(value) + value.length,
	})
})

test.each(['color: red', 'content: "!important"'])('no flag in "%s"', (css) => {
	expect(extract_importants(parse_declaration(css))).toEqual([])
})
