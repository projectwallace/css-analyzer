import { test, expect } from 'vitest'
import { parse_declaration } from '@projectwallace/css-parser/parse-declaration'
import { extract_importants } from './index.ts'

test.each([
	['color: red !important', '!important', '!important'],
	['color: red !IMPORTANT', '!IMPORTANT', '!important'],
	['color: red ! important', '! important', '!important'],
	['color: red !ie', '!ie', '!ie'],
	['color: red !IE', '!IE', '!ie'],
	['color: red!nospace', '!nospace', '!ie'],
	['color: red !test', '!test', '!ie'],
])('extract_importants("%s")', (css, value, text) => {
	const [match] = extract_importants(parse_declaration(css))
	expect(match).toMatchObject({
		value,
		text,
		line: 1,
		start_offset: css.lastIndexOf(value),
		end_offset: css.lastIndexOf(value) + value.length,
	})
})

test.each(['color: red', 'content: "!important"'])('no flag in "%s"', (css) => {
	expect(extract_importants(parse_declaration(css))).toEqual([])
})
