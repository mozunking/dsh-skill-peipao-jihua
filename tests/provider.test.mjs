// 技能注册契约测试：node --test 直接跑，无需 DSH 运行时。
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const plugin = await import(path.join(ROOT, 'index.js'))

function registered() {
  const seen = []
  plugin.apply({ skills: { registerProvider: (f) => seen.push(f()) }, logger: { info() {}, warn() {}, error() {} } })
  return seen[0]
}

test('bundle 入口导出 name / inject / apply', () => {
  assert.equal(typeof plugin.name, 'string')
  assert.deepEqual(plugin.inject, ['skills'])
  assert.equal(typeof plugin.apply, 'function')
})

test('apply 只注册一个 provider', () => {
  assert.ok(registered())
})

test('技能名满足 DSH 的 kebab-case 校验', async () => {
  const list = await registered().list()
  assert.equal(list.length, 1)
  assert.match(list[0].name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
})

test('候选带 resourceBase 与可调用标记', async () => {
  const c = (await registered().list())[0]
  assert.equal(c.resourceBase.kind, 'directory')
  assert.equal(path.resolve(c.resourceBase.path), ROOT)
  assert.equal(c.invocation.modelInvocable, true)
  assert.equal(c.invocation.userInvocable, true)
})

test('get 返回正文且已剥掉 YAML 头', async () => {
  const c = (await registered().list())[0]
  const got = await registered().get(c.name)
  assert.ok(got.content.length > 500)
  assert.equal(got.content.trimStart().startsWith('---'), false)
  assert.ok(got.content.includes('# '))
})

test('未知名字返回 undefined', async () => {
  assert.equal(await registered().get('no-such-skill'), undefined)
})
