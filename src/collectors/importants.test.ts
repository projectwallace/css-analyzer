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
		total_unique: 3,
		unique: { '!important': 2, '!ie': 2, '!test': 1 },
	})
})

test('finds flags inside at-rules, including @keyframes', () => {
	const actual = run(`
    @media (min-width: 1px) {
      a { color: red !important; }
    }
    @supports (display: grid) {
      a { width: 1px !ie; }
    }
    @keyframes fade {
      from { opacity: 0 !important; }
      to { opacity: 1; }
    }
  `)
	expect(actual).toEqual({
		total: 3,
		total_unique: 2,
		unique: { '!important': 2, '!ie': 1 },
	})
})

test('keeps the case with normalize: none', () => {
	const { unique } = analyze('a { color: red !IMPORTANT; margin: 0 !important; top: 0 !IE }', {
		result: importants({ normalize: 'none' }),
	}).result
	expect(plain({ total: 3, total_unique: unique.size, unique }).unique).toEqual({
		'!IMPORTANT': 1,
		'!important': 1,
		'!IE': 1,
	})
})

test('finds nothing without flags', () => {
	expect(run('a { color: red }')).toEqual({ total: 0, total_unique: 0, unique: {} })
})
