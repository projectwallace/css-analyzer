import { test, expect } from 'vitest'
import { parse_declaration } from '@projectwallace/css-parser/parse-declaration'
import { extract_importants } from './index.ts'

test.each([
	['color: red !important', '!important'],
	['color: red !IMPORTANT', '!IMPORTANT'],
	['color: red ! important', '! important'],
	['color: red !ie', '!ie'],
	['color: red !IE', '!IE'],
	['color: red!nospace', '!nospace'],
	['color: red !test', '!test'],
])('extract_importants("%s")', (css, value) => {
	const [match] = extract_importants(parse_declaration(css))
	expect(match).toMatchObject({
		value,
		text: value,
		line: 1,
		start_offset: css.lastIndexOf(value),
		end_offset: css.lastIndexOf(value) + value.length,
	})
})

test.each(['color: red', 'content: "!important"'])('no flag in "%s"', (css) => {
	expect(extract_importants(parse_declaration(css))).toEqual([])
})
