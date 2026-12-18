<h1 align="center">学生陪跑 · 做规划 | Peipao Planning</h1>

<p align="center"><b>让计划活过第三天 — plans that survive day three.</b></p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v1.0.0-1d5fd1?style=flat-square" alt="version v1.0.0">
  <img src="https://img.shields.io/badge/DSH-Agent%20Skill%20bundle-2f7ce0?style=flat-square" alt="DSH skill bundle">
  <img src="https://img.shields.io/badge/references-8-7eb2f2?style=flat-square" alt="8 references">
  <img src="https://img.shields.io/badge/Python-stdlib%20only-3776AB?style=flat-square" alt="stdlib only">
  <img src="https://img.shields.io/badge/license-source--available-64748b?style=flat-square" alt="source-available license">
</p>

<p align="center">
  <a href="SKILL.md">SKILL.md</a> · <a href="docs/DETAIL.md">插件说明</a> · <a href="#install-dsh">安装（DSH）</a> · <a href="#quick-start">30 秒上手</a> · <a href="#english">English</a>
</p>

绝大多数学生计划死在第 3 天——不是因为懒，是**计划本身排不下、没有兜底、崩一次就全崩**。

本仓库是一个 DSH 智能体技能包：装上后你说「帮我排这学期的计划」，智能体做的是**倒排**，不是列愿望。

## 它解决什么

| 常见死法 | 本技能的对策 |
|---|---|
| 「每天学 4 小时」（愿望值排班） | 开工先问**过去一周实际学了几小时**，用实测值排周骨架 |
| 学期计划里写「每天背 30 个单词」 | **五级计划**铁律：上一级只定「做到什么」，下一级才定「怎么做」 |
| 从今天往后堆任务 | **倒排**：从截止日往回推，超载分四档处置（`references/倒排算法.md`） |
| 崩一天就弃整张表 | 崩之前就写好 **If-Then 兜底** ＋ 断签救赎（`references/断签与拖延.md`） |
| 排得漂亮没人对账 | 里程碑必须「一个动作能量出来」，并**指定对账人** |

## 包内有什么

```
SKILL.md                      技能正文（做规划 · 让计划活过第三天）
references/倒排算法.md         倒排五步 + 超载四档判据
references/五级计划表.md       可打印的五级计划表
references/三档任务卡.md       ABC 三档任务卡（正常/降级/保底）
references/假期计划模板.md     寒暑假专项模板
references/断签与拖延.md       断签救赎、拖延处置话术
references/踩坑清单.md         14 条实测踩坑
references/方法论评审-达标与缺口.md  方法论对照评审
references/资源渠道与检索方法.md     书、课、真题去哪找
scripts/make_plan.py          负载检查器：排不下就退出码 1，不许硬排（仅标准库）
```

另含 DSH 插件层：`index.js`、`cordis.patch.yml`、`market.json`、`locale/{en,zh}.json`、`icon.svg`、`index.json`（市场索引）、`tests/`、`scripts/verify.mjs`。

<a id="install-dsh"></a>
## Install (DSH)

技能注册名 `peipao-jihua`，插件包名 `dsh-skill-peipao-jihua`。

1. 打开 DeepSeek Harness →「插件」→「发现」→ 添加插件源，填 `https://github.com/mozunking/dsh-skill-peipao-jihua`。
2. 安装「学生陪跑 · 做规划技能」，启用后在技能清单里应能看到 `peipao-jihua`。
3. 直接说「帮我排这学期的计划」，或用 `/peipao-jihua` 显式调用。

命令行装法（同一条 spec，`#` 后是发布 commit）：

```
git+https://github.com/mozunking/dsh-skill-peipao-jihua.git#<40位commit>
```

插件运行期只读包内 `SKILL.md`：**不联网、不写包外文件、不改 profile**。

<a id="quick-start"></a>
## Quick start

```sh
python3 scripts/make_plan.py --help    # 负载检查：任务小时数 vs 实测可用小时数
```

对智能体说：**「帮我排这学期数学的计划，期末要进班级前 10。」** 它会先问四件事——可验证目标、截止日、**实际**可用时长、上次为什么崩——问齐才动手排。

## 与「安韬蓝宝书」包的关系

同作者的另一个技能包 `dsh-skill-bluebook`（出一本可打印的复习册）与本包**互相独立**，可同时安装；两包技能名不同（`antao-bluebook` / `peipao-jihua`），互不引用，删任一个另一个照常工作。

## 许可

允许：给自己或自家孩子用、打印、改写、原样整包转发（保留授权声明）。

不允许（须书面授权）：改名冒充、售卖模板或技能包、放进付费课程/社群/网盘获利、把方法论改写后当原创成果发布。

全文见 [`版权与授权声明.md`](版权与授权声明.md)，英文摘要见 [`LICENSE`](LICENSE)。本包是规划方法与模板工具，**不保证分数提升、录取结果或习惯养成**；涉及心理健康与校园适应的判断，请以医生、心理咨询师或学校专业人员意见为准。

<a id="english"></a>
## English

A planning skill for students at any stage (primary school through job hunting). It refuses wishful scheduling: the weekly skeleton is built from hours actually observed in the last seven days, every milestone must be checkable by a single action, each task carries A/B/C tiers so a bad day downgrades instead of deleting, If-Then fallbacks are written before the week that will break, and a named person reconciles the plan once a week.

`scripts/make_plan.py` is a load checker that exits non-zero when the hours do not fit — it will not let you pretend. Python standard library only, no install step.

Install as a DeepSeek Harness bundle: add `https://github.com/mozunking/dsh-skill-peipao-jihua` as a plugin source under Plugins > Discover, enable it, then invoke `/peipao-jihua` or just ask for a term plan. The plugin reads only `SKILL.md` inside its own package: no network, no writes outside the package.

Source-available: free for personal, family and non-commercial teaching use; you may modify and redistribute the unrenamed package; reselling, paid courses and passing the methodology off as your own work require written permission. No guarantee of score or admission outcomes.

---

<p align="center">如果这个技能帮你把计划撑过了第三天，欢迎 Star；也欢迎在 Issues 里提名你想要的学段与场景。</p>
