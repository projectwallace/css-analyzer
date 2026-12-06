import { test, expect } from 'vitest'
import { analyze } from '../engine/analyzer.ts'
import { plain } from '../../test/test-utils.ts'
import { importants } from './importants.ts'

function run(css: string) {
	return plain(analyze(css, { result: importants() }).result)
}

test('counts unique flags', () => {
	const actual = run(`
    a {
      color: red !important;
      margin: 0 !IMPORTANT;
      width: 1px !ie;
      height: 1px !IE;
      top: 0 !test;
      content: '!important';
      left: 0;
    }
  `)
	expect(actual).toEqual({
		total: 5,
		total_unique: 2,
		unique: { '!important': 2, '!ie': 3 },
	})
})

test('finds nothing without flags', () => {
	expect(run('a { color: red }')).toEqual({ total: 0, total_unique: 0, unique: {} })
})

test('includes locations', () => {
	const { unique } = analyze('a { color: red !important }', {
		result: importants({ locations: true }),
	}).result
	expect(unique.get('!important')?.locations).toHaveLength(1)
})
