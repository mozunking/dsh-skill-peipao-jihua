// dsh-skill-peipao-jihua : register one Agent Skill into the DSH skill catalog.
// Contract: SkillDefinition / SkillProvider of @deepseek-ai/dsh-skill; shape follows the official dsh-skill-badge bundle.
// No @deepseek-ai/* import on purpose - node builtins only, so the bundle survives DSH minor upgrades.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SKILL_FILE = path.join(HERE, 'SKILL.md')
const PROVIDER_NAME = 'peipao-jihua'
const SKILL_ID = 'peipao-jihua'
const SKILL_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const FALLBACK_DESCRIPTION =
  'Peipao Planning v1.0.0: turn a grade and a goal - a term, a holiday, an exam countdown - into a back-planned schedule that survives day three: measured weekly hours, verifiable milestones, ABC task tiers, If-Then fallbacks and a named accountability partner.'
const INVOCATION = { modelInvocable: true, userInvocable: true }
const RESOURCE_BASE = { kind: 'directory', path: HERE }
// Rank mirrors the official BUNDLED_SKILL_RANK = 600 so the skill sits next to bundled ones in the catalog.
const SKILL_RANK = 600

function unquote(text) {
  const q = String.fromCharCode(39)
  const dq = String.fromCharCode(34)
  if (text.length > 1 && (text[0] === q || text[0] === dq) && text[text.length - 1] === text[0]) return text.slice(1, -1)
  return text
}

// Flat YAML reader: top-level key: value only; indented lines are appended to the previous key.
function parseFlatYaml(text) {
  const out = {}
  let key = null
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    if (/^\s/.test(line)) {
      if (key) out[key] = (out[key] + ' ' + line.trim()).trim()
      continue
    }
    const at = line.indexOf(':')
    if (at === -1) { key = null; continue }
    key = line.slice(0, at).trim()
    out[key] = unquote(line.slice(at + 1).trim())
  }
  return out
}

// The registered body drops the YAML front matter: the id comes from this file, the Chinese title stays in the markdown H1.
function readSkill() {
  const raw = fs.readFileSync(SKILL_FILE, 'utf8')
  const fence = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/.exec(raw)
  if (!fence) return { description: FALLBACK_DESCRIPTION, content: raw }
  const meta = parseFlatYaml(fence[1])
  const description = (meta.description || '').trim() || FALLBACK_DESCRIPTION
  return { description, content: raw.slice(fence[0].length) }
}

function candidate(description) {
  return {
    name: SKILL_ID,
    description,
    invocation: INVOCATION,
    provider: PROVIDER_NAME,
    source: 'plugin',
    path: SKILL_FILE,
    resourceBase: RESOURCE_BASE,
    rank: SKILL_RANK,
    locator: SKILL_ID,
  }
}

const provider = {
  name: PROVIDER_NAME,
  list() {
    try {
      if (!SKILL_ID_PATTERN.test(SKILL_ID)) return []
      return [candidate(readSkill().description)]
    } catch {
      return []
    }
  },
  get(name) {
    if (name && name !== SKILL_ID) return undefined
    try {
      const skill = readSkill()
      return {
        name: SKILL_ID,
        description: skill.description,
        invocation: INVOCATION,
        provider: PROVIDER_NAME,
        source: 'plugin',
        path: SKILL_FILE,
        resourceBase: RESOURCE_BASE,
        content: skill.content,
      }
    } catch {
      return undefined
    }
  },
}

export const name = 'skill-peipao-jihua'
export const inject = ['skills']

export function apply(ctx) {
  if (!fs.existsSync(SKILL_FILE)) {
    ctx?.logger?.warn?.('[skill-peipao-jihua] SKILL.md missing, the skill will not show up in the catalog')
    return
  }
  ctx.skills.registerProvider(() => provider)
}
