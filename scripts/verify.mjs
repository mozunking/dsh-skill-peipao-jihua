#!/usr/bin/env node
// 包级自检：结构 + 技能注册冒烟 + 文本层查敏 + 市场索引复核，结果落 自检/结果.json。
// 只用 node 内置模块；两个包共用同一份脚本（口径全部从 package.json / market.json / locale 读）。
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { validateIndex } from './make-index.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const checks = []
const info = {}
const tidy = (text) => String(text === undefined ? '' : text).split(ROOT).join('<PKG-ROOT>')
function check(name, pass, detail) { checks.push({ name, pass: Boolean(pass), detail: tidy(detail) }) }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), 'utf8') }
function exists(rel) { return fs.existsSync(path.join(ROOT, rel)) }
function isKebab(s) {
  if (!s) return false
  let prevDash = false
  for (const ch of s) {
    const ok = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch === '-'
    if (!ok) return false
    if (ch === '-') { if (prevDash) return false; prevDash = true } else prevDash = false
  }
  return !prevDash
}
function git(args) {
  const r = spawnSync('git', ['-C', ROOT].concat(args), { encoding: 'utf8' })
  return r.status === 0 ? String(r.stdout).trim() : null
}

// 1) package.json 口径
let pkg = null
try { pkg = JSON.parse(read('package.json')) } catch (e) { check('package.json 可解析', false, e.message) }
if (pkg) {
  const parts = String(pkg.version || '').split('.')
  check('包名与版本口径', typeof pkg.name === 'string' && pkg.name.length > 2 && parts.length === 3 && /^[0-9]+$/.test(parts[0]) && /^[0-9]+$/.test(parts[1]) && /^[0-9]/.test(parts[2]), pkg.name + '@' + pkg.version)
  check('type=module 且 main=index.js', pkg.type === 'module' && pkg.main === 'index.js', pkg.type + ' / ' + pkg.main)
  check('engines.dsh 已声明且非 workspace', Boolean(pkg.engines && pkg.engines.dsh) && !String(pkg.engines.dsh).includes('workspace:'), pkg.engines && pkg.engines.dsh)
  check('license 可发布（MIT 或 SEE LICENSE IN）', /SEE LICENSE IN/.test(String(pkg.license || '')) || String(pkg.license || '') === 'MIT', pkg.license)
  check('repository/bugs/homepage 指向本仓', String((pkg.repository || {}).url || '').includes('github.com/') && Boolean(pkg.bugs) && Boolean(pkg.homepage), pkg.repository && pkg.repository.url)
  check('keywords 含 dsh 三件套', ['dsh', 'dsh-bundle', 'dsh-plugin'].every((k) => (pkg.keywords || []).includes(k)), (pkg.keywords || []).join(','))
  const ex = pkg.exports || {}
  check('exports 齐三项', ex['.'] === './index.js' && ex['./package.json'] === './package.json' && Boolean(ex['./icon']), JSON.stringify(Object.keys(ex)))
  check('dsh.bundle.patch 已声明', Boolean(pkg.dsh && pkg.dsh.bundle && pkg.dsh.bundle.patch), JSON.stringify(pkg.dsh))
  const f = pkg.files || []
  const need = ['index.js', 'SKILL.md', 'locale/', 'icon.svg', 'docs/', 'market.json']
  check('files 覆盖安装必需资源', need.every((n) => f.includes(n)), f.length + ' 项')
  info.filesField = f.length
}

// 2) 必备文件
const required = ['index.js', 'SKILL.md', 'README.md', 'LICENSE', 'icon.svg', 'market.json', 'cordis.patch.yml', 'docs/DETAIL.md', 'locale/en.json', 'locale/zh.json', '版权与授权声明.md']
const missing = required.filter((rel) => !exists(rel) || fs.statSync(path.join(ROOT, rel)).size === 0)
check('必备文件齐且非空', missing.length === 0, missing.join(', ') || required.length + ' 份')

// 3) 语言包与详情页
let zh = null, en = null
try { zh = JSON.parse(read('locale/zh.json')).meta; en = JSON.parse(read('locale/en.json')).meta } catch (e) { check('locale 可解析', false, e.message) }
if (zh && en) {
  check('locale 标题齐（中英）', Boolean(zh.title) && Boolean(en.title), zh.title + ' / ' + en.title)
  check('locale 描述够长', String(zh.description).length >= 20 && String(en.description).length >= 20, String(zh.description).length + '/' + String(en.description).length)
  check('detail 指向存在的文件', Boolean(zh.detail) && zh.detail === en.detail && exists(zh.detail), zh.detail)
}

// 4) 图标
if (exists('icon.svg')) {
  const svg = read('icon.svg')
  const bytes = fs.statSync(path.join(ROOT, 'icon.svg')).size
  check('icon 为 svg 且体积合理', svg.trimStart().startsWith('<svg') && bytes <= 256 * 1024, bytes + ' B')
  check('icon 有无障碍标注', svg.includes('role=') && svg.includes('aria-label='), '')
  check('icon 可内联进索引（≤32KiB）', bytes <= 32 * 1024, bytes + ' B')
}

// 5) cordis.patch.yml
if (exists('cordis.patch.yml')) {
  const y = read('cordis.patch.yml')
  check('patch 含 insert 段且绑本包名', y.includes('- insert:') && (!pkg || y.includes('name: ' + pkg.name)), '')
}

// 6) SKILL.md 前置页与正文
const raw = exists('SKILL.md') ? read('SKILL.md') : ''
const fence = raw.startsWith('---') ? raw.slice(4, raw.indexOf('\n---', 4)) : ''
check('SKILL.md 有 YAML 头', fence.length > 0, fence.length + ' B')
const fmDesc = (fence.split('\n').find((l) => l.startsWith('description:')) || '').slice(12).trim()
check('SKILL.md description 长度合规', fmDesc.length >= 40 && fmDesc.length <= 1024, fmDesc.length)

// 7) 入口实现
const entry = exists('index.js') ? read('index.js') : ''
check('index.js 不 import 任何 @deepseek-ai 包', !/from .@deepseek-ai/.test(entry), '')
check('index.js 导出 name/inject/apply', entry.includes('export const name') && entry.includes('export const inject') && entry.includes('export function apply'), '')

// 8) 技能注册冒烟（mock ctx，无需 DSH 运行时）
let provider = null
try {
  const plugin = await import(path.join(ROOT, 'index.js'))
  const seen = []
  plugin.apply({ skills: { registerProvider: (f) => seen.push(f()) }, logger: { info() {}, warn() {}, error() {} } })
  check('apply 注册了恰好一个 provider', seen.length === 1, seen.length)
  provider = seen[0]
} catch (e) { check('apply 未抛异常', false, e.message) }
if (provider) {
  const list = await provider.list()
  check('list 返回单个候选', Array.isArray(list) && list.length === 1, JSON.stringify(list.map((x) => x && x.name)))
  const c = list[0] || {}
  check('注册名满足 kebab-case 契约', isKebab(c.name), c.name)
  check('候选描述非空', String(c.description || '').length >= 20, String(c.description || '').length)
  check('invocation 模型与用户双开', Boolean(c.invocation && c.invocation.modelInvocable && c.invocation.userInvocable), JSON.stringify(c.invocation))
  check('resourceBase 指向包根', Boolean(c.resourceBase && c.resourceBase.kind === 'directory' && path.resolve(c.resourceBase.path) === ROOT), c.resourceBase && c.resourceBase.path)
  const got = await provider.get(c.name)
  check('get 返回完整正文', Boolean(got && got.content && got.content.length > 500), got && got.content && got.content.length)
  check('正文已剥 YAML 头', Boolean(got && !got.content.trimStart().startsWith('---')), '')
  check('get 未知名字返回空', (await provider.get('no-such-skill')) === undefined, '')
}

// 9) 市场索引
if (exists('index.json')) {
  let doc = null
  try { doc = JSON.parse(read('index.json')) } catch (e) { check('index.json 可解析', false, e.message) }
  if (doc) {
    let err = null
    try { validateIndex(doc, 'git+https://github.com/mozunking/x/index.json') } catch (e) { err = e.message }
    check('index.json 通过 Format-1 校验', err === null, err || 'ok')
    const p = (doc.plugins || [])[0] || {}
    const ver = (p.versions || [])[0] || {}
    check('index 包名/版本与 package.json 一致', p.name === (pkg && pkg.name) && ver.version === (pkg && pkg.version), p.name + '@' + ver.version)
    const commit = (ver.source || {}).commit || ''
    check('index commit 为 40 位小写十六进制', /^[0-9a-f]{40}$/.test(commit), commit)
    const anc = git(['merge-base', '--is-ancestor', commit, 'HEAD'])
    check('index commit 在本仓历史里', git(['rev-parse', 'HEAD']) === null ? true : anc !== null, commit.slice(0, 8))
    check('index.json 已被 git 跟踪', git(['ls-files', '--error-unmatch', 'index.json']) !== null, '')
    check('索引标签已在 metadata 声明', (() => {
      const declared = Object.keys((((doc.metadata || {}).labels) || {}))
      return ((p.metadata || {}).labels || []).every((l) => declared.includes(l))
    })(), JSON.stringify((p.metadata || {}).labels))
  }
} else {
  check('index.json 尚未生成', false, 'run: node scripts/make-index.mjs --commit=<sha> --url=<repo>')
}

// 10) 文本层查敏（签名用拼接写：避免这份脚本自身命中自己的规则）
const TEXT_EXT = ['.md', '.py', '.sh', '.json', '.yml', '.yaml', '.html', '.js', '.mjs', '.txt', '.css']
const JUNK = ['__pycache__', '.pyc', '.pyo', '.DS_Store', '.env', '.pem', '.key', '.p12', '.log']
const textFiles = []
const junk = []
let allFiles = 0
const walk = (dir) => {
  for (const ent of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'node_modules' || ent.name === '自检') continue
    const rel = path.join(dir, ent.name)
    if (ent.isDirectory()) { walk(rel); continue }
    allFiles += 1
    if (JUNK.some((j) => ent.name === j || ent.name.endsWith(j))) junk.push(rel)
    const dot = ent.name.lastIndexOf('.')
    if (dot > 0 && TEXT_EXT.includes(ent.name.slice(dot).toLowerCase())) textFiles.push(rel)
  }
}
walk('')
const HOME_MARK = '/Us' + 'ers/'
const USER_MARK = 'hf' + 'y'
const SIGS = ['ghp' + '_', 'gho' + '_', 'ghu' + '_', 'ghs' + '_', 'ghr' + '_', 'github_pat' + '_', 'AK' + 'IA', 'BEGIN ' + 'PRIVATE KEY', 'BEGIN RSA ' + 'PRIVATE KEY', 'Bear' + 'er ', 'api' + 'k:', 'sk' + '-']
const isWordChar = (ch) => (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch === '_'
const hits = []
function emailish(line) {
  const at = line.indexOf('@')
  if (at < 1) return null
  const prev = line.charAt(at - 1)
  if (!isWordChar(prev)) return null
  const rest = line.slice(at + 1)
  const dot = rest.indexOf('.')
  if (dot < 1) return null
  const domain = rest.slice(0, dot)
  if (/[^A-Za-z0-9._-]/.test(domain)) return null
  const tail = rest.slice(dot + 1).match(/^[A-Za-z]{2,}/)
  if (!tail) return null
  return line.slice(Math.max(0, at - 12), at + 22)
}
let skippedBase64Lines = 0;
for (const rel of textFiles) {
  const text = read(rel)
  // 内联 base64 图片行只作凭据前缀扫描，路径与数字启发式跳过——随机码里会撞出本机用户名这类巧合（含内联图片的文档实测 6 处假阳性）。
  const linesAll = text.split('\n')
  const prose = linesAll.filter((l) => { if (l.includes('base64,')) { skippedBase64Lines += 1; return false } return true }).join('\n')
  if (prose.includes(HOME_MARK)) hits.push({ file: rel, kind: '本机绝对路径' })
  if (prose.includes(USER_MARK)) hits.push({ file: rel, kind: '本机用户名' })
  for (const sig of SIGS) {
    const at = text.indexOf(sig)
    if (at === -1) continue
    if (sig === 'sk' + '-' && at > 0 && isWordChar(text.charAt(at - 1))) continue
    hits.push({ file: rel, kind: '凭据样式 ' + sig })
  }
  const lines = prose.split('\n')
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const em = emailish(line)
    if (em && !line.includes('github.com') && !line.includes('example.')) hits.push({ file: rel + ':' + (i + 1), kind: '邮箱样式', sample: em })
    let cur = ''
    for (const ch of line + ' ') {
      if (ch >= '0' && ch <= '9') { cur += ch; continue }
      if (cur.length === 11 && cur.charAt(0) === '1' && '3456789'.includes(cur.charAt(1))) hits.push({ file: rel + ':' + (i + 1), kind: '手机号样式' })
      if (cur.length === 15 || cur.length === 18) hits.push({ file: rel + ':' + (i + 1), kind: '身份证样式' })
      cur = ''
    }
  }
}
const byKind = (tag) => hits.filter((h) => h.kind.includes(tag))
check('文本层无本机绝对路径与用户名', byKind('本机').length === 0, byKind('本机').slice(0, 4).map((h) => h.file + '(' + h.kind + ')').join(' | ') || 0)
check('文本层无硬凭据样式', byKind('凭据').length === 0, byKind('凭据').slice(0, 4).map((h) => h.file).join(' | ') || 0)
check('文本层无邮箱/手机号/身份证样式', byKind('邮箱').length === 0 && byKind('手机').length === 0 && byKind('身份证').length === 0, hits.filter((h) => h.kind.includes('邮箱') || h.kind.includes('手机') || h.kind.includes('身份证')).slice(0, 4).map((h) => h.file + '(' + h.kind + ')').join(' | ') || 0)
check('无缓存/密钥类垃圾文件', junk.length === 0, junk.join(', ') || 0)

// 11) 独立包内不能有 ../ 跨包链接
const crossRef = read('SKILL.md').split('\n').map((l, i) => (l.includes('../') ? 'SKILL.md:' + (i + 1) : null)).filter(Boolean)
check('SKILL.md 内无 ../ 相对引用（独立包内解析不到）', crossRef.length === 0, crossRef.join(' | ') || 0)

info.textFiles = textFiles.length
info.totalFiles = allFiles
info.realNameFiles = textFiles.filter((rel) => read(rel).includes('安' + '韬')).length
info.referenceFiles = exists('references') ? fs.readdirSync(path.join(ROOT, 'references')).length : 0
const du = spawnSync('du', ['-sk', ROOT], { encoding: 'utf8' })
info.sizeKiB = du.status === 0 ? du.stdout.split('\t')[0] : 'n/a'
info.skippedBase64Lines = skippedBase64Lines

const pass = checks.every((c) => c.pass)
fs.mkdirSync(path.join(ROOT, '自检'), { recursive: true })
fs.writeFileSync(path.join(ROOT, '自检/结果.json'), JSON.stringify({ pass, package: pkg && pkg.name, version: pkg && pkg.version, generatedAt: new Date().toISOString(), checks, info }, null, 2) + '\n')
for (const c of checks) console.log((c.pass ? 'ok   ' : 'FAIL ') + c.name + (c.detail ? '  -> ' + c.detail : ''))
console.log(JSON.stringify({ pass, checks: checks.length, failed: checks.filter((c) => !c.pass).length, info }))
if (!pass) process.exit(1)
