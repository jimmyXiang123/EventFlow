# 功能方案：任务简报导出（Brief Export）

状态：待评审 ｜ 日期：2026-11-27 ｜ 作者：WorkBuddy
需求原文要点：任务生成后系统自动整理任务内容 → 生成正式/自然的邮件或文本段 → 正文只读，只能在旁侧字段面板改**执行者**与**截止日期** → 修改实时反映预览 → 确认后自动下载 Word。

---

## 1. 现状锚点（接入位置分析的事实基础）

当前创建流程为四步向导（`NewTaskFlow.tsx` 的 `STEPS = ['capture', 'understand', 'build', 'confirm']`）：

```
capture（粘贴邮件）→ understand（AI/离线解析出框架）→ build（框架编辑：步骤/依赖/日期/负责人）
→ confirm（预览计划清单 + 命名 + 选择归入项目）→ savePlan()（落库 + toast "Created ... with N tasks"）
```

与本需求相关的现有资产：

| 资产 | 位置 | 与本功能的关系 |
|------|------|---------------|
| `plan.tasks`（含 `ownerId/date/name/details`） | store `plan` 切片 | 简报的唯一数据源，字段完备 |
| `goToConfirm()` → `flowStep: 'confirm'` | store | 简报步骤应插在 confirm 之后、savePlan 之前或之后 |
| `savePlan()` 双分支（新建/追加）+ `commit` + `cloudWrite` | store 1349 起 | 保持不动；简报是它的**后置动作或旁路** |
| Toast 带 kind 与 4.2s 自毁 | ui.tsx `Toast` | 可作为"简报已生成"的轻提醒，不能承载交互 |
| 依赖极简：react / react-dom / zustand（无任何文档生成库） | package.json | Word 导出必须走零依赖路线（见 §5） |
| `t()` 双语 860+ 键 | labels.ts | 所有新文案中英双区 |

## 2. 候选接入位置对比

### 方案 A：向导内新增第五步 `brief`（confirm 之后、savePlan 同时）

用户在 confirm 看完任务清单、点「保存并生成简报」后，流程不关闭，进入简报步：左预览右字段面板，点「确认并下载」→ 同时执行 `savePlan()` + 生成 .doc + `a.click()` 下载 → toast。

- 优点：① 与"任务生成后"的时机完全吻合，用户心智连续（刚检查完任务，顺手发通知）；② 数据就在 `plan` 切片里，无需从已保存项目回读；③ 修改执行者/截止日可以**反向同步进即将保存的 plan**——简报发出后系统数据与邮件内容天然一致，这是本方案最大的产品价值；④ 向导已有分步状态机、返回导航、Start over 确认，全部复用。
- 缺点：创建流程变长一步；对"不需要简报"的用户是多余一屏（用「跳过」按钮解决）。

### 方案 B：保存后的 toast 行动作 / 项目页导出按钮

savePlan 成功后 toast 带「生成简报」动作，或 Team 项目头加「Export brief」，打开 Dialog 走同样的 预览+面板。

- 优点：不拉长主流程；老项目随时可导出（复用价值高）。
- 缺点：① toast 4.2 秒自毁，作为入口太脆弱；② 此时数据在 `projects[]` 里，需要新增"从项目反向构造 plan 视图"的胶水；③ 编辑执行者/截止日的改动语义变成"改真实项目数据"——在导出场景里静默改库，违反最小惊讶原则，需要显式"仅本次简报 / 同时更新项目"的选择，复杂度反超方案 A。

### 方案 C：TaskSheet（单任务面板）内导出

- 直接排除：本需求对象是**整个任务包**（多任务、含依赖叙述），TaskSheet 粒度是单任务；且 TaskSheet 在保存后的编辑语境里，不符合"任务生成后"时机。

### 推荐：**A 为主链路 + B 的对话框版作为二次入口**

一期只做 A（含跳过）；数据模型按"输入是 `Project | Plan` 联合"设计，二期在项目页加一个按钮即可复用同一组件（`BriefDialog`），不产生第二次重构。

## 3. 交互流程（方案 A 细化）

```
confirm 步骤
  ├─ [跳过，直接保存]           → 现行 savePlan()，行为不变
  └─ [保存并生成简报]（新主按钮）→ flowStep: 'brief'，store 写入 briefDraft
brief 步骤（左右分栏，复用 dialog 版式）
  ├─ 顶部：语气切换 [正式邮件 | 自然段落]（formal | natural）
  ├─ 左：预览卡（只读，白底 + 「内容由任务自动整理，如需改动请用右侧面板」小字）
  │     formal  → 主题行 + 称呼 + 逐任务段落（负责人、日期、依赖先后、要点）+ 收束段
  │     natural → 一段连贯叙述（按依赖序串联任务，无邮件格式壳）
  ├─ 右：字段面板（每个任务两行）
  │     ├─ 执行者：复用 StatusSelect 同风格的成员下拉（数据源 = users 中项目相关人）
  │     └─ 截止日期：复用现有日历选择器组件
  │     改动 → 更新 briefDraft → 预览即时重排（负责人名/日期文字在模板函数内重取）
  ├─ [重新生成]（语气切换即触发，无需独立按钮）
  ├─ [确认并下载] → savePlan()（把 briefDraft 的 owner/date 合并回 plan.tasks 一并落库）
  │                → buildBriefDocument(briefDraft, tone) → 浏览器下载 <项目名>-简报.doc
  │                → toast success「简报已下载，项目已保存」→ 关流向导
  └─ [取消] → 回 confirm，不落库
```

边界情形：保存被拒（storageFailed/云写失败）→ 不下载、toast danger、停留本步可重试；项目名未填 → 沿用现有 `nameFromRequirement` 兜底；任务列表为空的防御与 savePlan 相同。

## 4. 状态同步与数据流

**单一事实源原则**：`briefDraft` 是 `plan.tasks` 的浅拷贝投影，只允许两个字段可写。

```
plan ──(进入 brief 时快照)──▶ state.briefDraft: {
  tone: 'formal' | 'natural',
  tasks: Array<{ id, name, details, ownerId, date, dependsOn }>,  // 与 Task 同构子集
}
briefBEdit(taskId, patch)  → set(briefDraft.tasks[i].ownerId/date)
preview = memo(buildBriefText(briefDraft))      // 纯函数，改字段即重渲染
download = buildBriefDocument(briefDraft, tone) // 纯函数 → string(HTML) → Blob
确认    = mergeBriefIntoPlan(briefDraft) → savePlan()  // owner/date 回写 plan，一次落库
```

- 预览不做富文本、不做 contenteditable——"实时同步"退化为**纯函数重渲染**，没有双向绑定、没有光标保持问题，实现风险降到最低；
- 面板编辑仅两字段，与 TaskSheet 的 `updateDraft` 互不干扰（不同切片）；
- 云模式无需新表：简报本体不落库（可再生），落库的只是合并后的任务数据；
- 取消 = 丢弃 briefDraft，plan 不变。

## 5. Word 导出技术选型（零依赖约束下）

| 路线 | 做法 | 评价 |
|------|------|------|
| **W1. Word-HTML（推荐）** | `buildBriefDocument` 产出带 `xmlns:w="urn:schemas-microsoft-com:office:word"` 头的单文件 HTML，`Blob` + `URL.createObjectURL` 以 `.doc` 下载 | Word/WPS 双端可直接打开且保留标题层级/表格/字体；与项目零新增依赖；转换逻辑是纯字符串拼接，可进 logic.test.mjs 单测 |
| W2. 手写最小 OOXML .docx | zip(stored) + CRC32 手写 docx 包 | 真 .docx 后缀，但代码量 ~150 行且格式雷区多，收益不值 |
| W3. 引入 docx/jszip 依赖 | npm 安装成熟库 | 最稳但违背依赖极简原则，包体积 +50KB 起 |

一期 W1；若课程/展示对 .docx 后缀有硬要求，再升级 W3（接口已按 `buildBriefDocument → string` 抽象，替换成本一处）。文件名规则：`<项目名>-brief-<YYYYMMDD>.doc`，项目名过滤 `/\:*?"<>|`。

## 6. 需要调整的核心模块与职责边界

| 模块 | 改动 | 职责边界（明确不做） |
|------|------|---------------------|
| `src/lib/briefComposer.ts`（**新增**） | 纯函数：`buildBriefText(brief, tone)` 邮件/段落文本、`buildBriefDocument(brief, tone)` Word-HTML 串 | 不碰 store、不碰 DOM、不 i18n（接收已翻译的标签词）；全部可单测 |
| `src/components/BriefPanel.tsx`（**新增**） | brief 步骤 UI：语气切换、预览、字段面板、按钮组 | 不做落库与下载触发（回调交给 NewTaskFlow）；不直接读写 plan |
| `src/state/projectStore.ts` | `flowStep` 联合类型加 `'brief'`；新增 `briefDraft` 切片 + `enterBrief()` / `briefEdit()` / `confirmBrief()` 三动作；`CLEAR_FLOW` 纳入 briefDraft | confirmBrief 是唯一合并回 plan 的口子，其余动作不得改 plan |
| `src/components/NewTaskFlow.tsx` | confirm 步拆双主按钮；按 flowStep 渲染 BriefPanel；下载触发（Blob + a.click）放这里 | 不写模板逻辑（在 composer）、不写面板细节（在 BriefPanel） |
| `src/i18n/labels.ts` | 新增约 14 键 ×2 语言（按钮、语气名、预览只读提示、面板标签、toast 两条） | — |
| `src/styles.css` | brief 分栏版式（复用 `.split` / `.dialog-body` 既有类），预览卡纸张感 | 不新增布局体系 |
| `qa/check-create.js` 或新增 `qa/check-brief.js` | 断言：进 brief、改 owner/date 预览文本变化、下载文件名、确认落库后任务 owner 已更新、取消无副作用 | — |

## 7. 文案要点（预览只读 + 引导进面板）

预览底部固定小字：「简报内容由任务自动整理。正文不可直接编辑——在右侧面板修改执行者或截止日期，这里会同步更新。」（正式/自然两种语气切换时预览上方出现语气说明一句。）

## 8. 分期

- **一期（本方案）**：向导内 brief 步 + 跳过按钮 + .doc 下载 + owner/deadline 双字段面板 + 合并落库。
- **二期**：项目页「Export brief」按钮复用 BriefPanel（数据源换成已存 Project）；语气第三档「给导师的汇报体」。
- **三期（可选）**：brief 步之后追加"一键复制邮件正文"（navigator.clipboard）。

## 9. 风险与对策

| 风险 | 对策 |
|------|------|
| 下载动作在部分浏览器需用户手势 | 下载只挂在「确认并下载」按钮 click 上，绝不用 setTimeout 异步触发 |
| 合并落库使 confirm 页所见与最终保存不一致 | brief 面板改动即时在预览体现，保存前任务清单不再可改，语义为"以简报为准"，并在 toast 明确 |
| Word 打开 .doc(HTML) 字体回退 | 文档内声明 宋体/Calibri 双字体栈 + 显式字号，纯段落无复杂样式 |
| 云模式写失败但已下载 | 先 savePlan 成功后才触发下载，顺序不可反 |
