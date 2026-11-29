# CSI405 Individual Project — 要求拆解、差距清单与 Demo 拍摄脚本

> 依据：`E:/CSI405/CSI405_IndividualProject_Paper.pdf`（共 6 页）
> 核对方式：文字提取 + 第 2/3/4 页原页图像逐字复核
> 核对日期：2026-11-16
> 页码均指 PDF 文件页序（Page 1–6），非印刷页码
> **按本次要求：忽略文档中所有 AI disclosure / AI usage disclosure 相关条款**（PDF Page 5「Artificial Intelligence Permissions」整节不纳入差距清单）

---

## 0. 一句话结论

评分权重最大的「评估」(17/50) 与「演示」(30/100) 两项几乎没有产出物；报告草稿的**系统章节已于 2026-11-16 按真实代码升级完毕**（见 G2 执行结果）。**个人项目本就是在小组项目基础上做进一步改进，所以有出入是应当的，而且这些改进正是 Design / System / Results 与 originality 的得分点。**唯一仍然成立的要求是：报告必须与**你最终提交的个人项目代码**一致（这是针对「陈述 vs 提交物」，不是「陈述 vs 前一阶段」）。后端与服务器架构也属于可以改变的范围。当前最该做的是：补用户研究并回填 §5 → 完成 10 分钟演示录制 → 打包 D1/D3/D4 三项交付物。

---

## 1. 要求逐项拆解

### 1.1 行政与格式（Page 1–2）

| 编号 | 要求原文要点 | 出处 |
|---|---|---|
| A1 | Coursework accounts for **70%** of final marks; total marks **100** | P1 / P2 |
| A2 | **The report and the summary should be written in English** | P1 |
| A3 | Release date **September 9** | P2 |
| A4 | Due date — **Demonstration: December 11 (Friday)** | P2 |
| A5 | Due date — **Report, summary, final application, and source code: 11:59 PM December 13 (Sunday)** | P2 |
| A6 | **D1. Demonstration** | P2 |
| A7 | **D2. A written report** | P2 |
| A8 | **D3. A short summary of the project (abstract, one or two pictures/videos, the final application, as well as a users' manual for using your interface) to be added to the Project Gallery** | P2 / P4 |
| A9 | **D4. Source code** | P2 |
| A10 | Report format: **no more than 20 pages (including the reference list)**；**12pt Times New Roman**；**Double spacing**；**Margins: Normal (1 inch on all sides)**；**Reference style: APA** | P2 |
| A11 | Naming: `CSI405_StudentID_StudentName_Report.pdf` / `CSI405_StudentID_StudentName_Summary.zip` / `CSI405_StudentID_StudentName_Sourcecode.zip` | P2 |
| A12 | Submission: Box (link will be given) | P2 |

### 1.2 Coursework specification（Page 3）

| 编号 | 要求 |
|---|---|
| B1 | **design, implement, and evaluate** an interactive system for **presenting and delving into data within a certain area** |
| B2 | **All project topics must be approved by the Module Leader** |
| B3 | Assessed on **originality and innovation**；**technical complexity alone will not result in a higher mark** |
| B4 | 承接 Group project 已有三件产出：① listed motivation, research issues ② made the low fidelity prototypes ③ tested the prototypes with end users |
| B5 | **Design** — consider the **design principles** and **revise the design if necessary** |
| B6 | **Implementation** — any appropriate IDE / language（Unity, HTML, JavaScript, WebGL 等） |
| B7 | **Evaluation** 七步：① setup **study goal and research questions** ② design a **user study plan**（quantitative or qualitative）③ choose **participants, apparatus, and tasks** ④ **conduct the user study** ⑤ **collect user performance data** ⑥ **analyze the data** ⑦ **discuss the conclusion** |

### 1.3 Marking Criteria（Page 4）

| 编号 | 项目 | 分值 | 描述原文要点 |
|---|---|---|---|
| C1 | **D1. Demonstration** | **30** | present your work by doing a **10-minute demo** |
| C2 | D2. Introduction | 8 | introduce the whole interactive system, **motivation**, the **representative users and tasks** |
| C3 | D2. Design | 4 | discuss **design principles, considerations, and heuristics**（**why they are used**）, **show and discuss how they are applied** in the design |
| C4 | D2. Prototypes and walk-through study | 6 | ① **show screenshots** of the physicalization or prototypes **and explain them** ② explain **how the walk-through evaluation was conducted** ③ explain **how you used prototypes to make or improve your design, what have been improved** ④ explain **why prototypes are important / how physicalization helps you to think** |
| C5 | D2. System | 11 | **show and explain** the interactive system（**the interface, interaction techniques, etc**）, **how it was implemented** |
| C6 | D2. Evaluation | **17** | present the **usability study**（**goal, participants, apparatus, evaluation methods and procedures**）, and **discuss the results** |
| C7 | D2. Results and Discussion | 4 | conclude what have been done, discuss **what can be improved in future** |
| C8 | **D3. Summary** | **10** | abstract + **one or two pictures/videos** + **the final application** + **a users' manual** → Project Gallery |
| C9 | **D4. Source code** | **10** | hand in **the source code**, as well as **the instructions for compiling the program** |

分值校验：30 + (8+4+6+11+17+4 = 50) + 10 + 10 = **100**。

### 1.4 已按要求忽略的内容

- Page 5「Artificial Intelligence Permissions」整节（工具名 / 版本 / 访问日期 / 角色详述 / Acknowledgement 与 slides 中披露）— **按用户指示不拆解、不列入缺失、不修改**。
- 附带说明（非 AI disclosure，保留为提醒）：Page 5 迟到扣分规则（每个工作日扣 5%，最多 25%；超过 5 个工作日记 0）、Page 5–6 学术诚信条款（尤其「altering data … or making up a portion or whole set of data」与「requesting another party to prepare all or part of an assignment」）仍然有效，会影响下面 G1 的做法。

---

## 2. 当前完成情况对照

| 要求 | 现状与证据 | 判定 |
|---|---|---|
| B1 / C5 可运行系统 | `src/` 16 个 .ts + 12 个 .tsx；4 个页面（Home / Personal / Team / History）；5 步创建流程（Describe → Framework → Plan → Confirm → Save）；接入 GLM-4-Flash 同源代理；`pnpm test` 89 断言 + `pnpm check:ui` 9 组 | ✅ 超额完成 |
| B5 / C3 设计原则 | 草稿 §2.1–2.4：可见性、预防优于报错、识别优于回忆、可解释性 | ✅ 已成文（但需对齐新实现） |
| B4 / C4 原型与 walk-through | 草稿 §3.1–3.4 有七屏清单、三 pass、五条发现、物理化论证；`docs/course/` 有小组报告 | ⚠️ 文字完成，**缺原型截图文件** |
| C2 Introduction | 草稿 §1.1–1.5：问题、动机、R1–R4、四个 personas | ⚠️ 完成，但有 `<student id>` 占位 |
| C7 Results & Discussion | 草稿 §6.1–6.2 完整 | ⚠️ 完成，但结论基于旧实现 |
| C6 Evaluation（17 分） | 草稿 §5.1–5.8 只有**研究设计**；§5.4 / §5.9 / §5.10 / §5.11 全是 `<Complete …>` 占位符；仓库内无同意书、问卷、SUS、原始数据、转录、结果表 | ❌ **执行 0%** |
| C1 Demo（30 分） | 无脚本、无录制、无 10 分钟版本；`docs/course/project-plan-w7-w13.md` 里写成「3 分钟主线演示脚本」 | ❌ **未开始，且计划写错时长** |
| C8 D3 Summary（10 分） | 有 `docs/manual/user-manual.md`（中文、标 CW2、描述旧四步流程）+ `docs/manual/eventflow-user-manual.docx`；无 abstract、无图片/视频包、无 final application 打包、无 zip | ❌ 缺包，且手册过时 / 非英文 |
| C9 D4 Source code（10 分） | README §1 有 `pnpm install / dev / build / preview`；无独立编译说明文件、无 zip、`.env.local` 含真实 API key | ⚠️ 内容有，**交付形态不合格且有泄密风险** |
| A10 报告格式 | `docs/course/ip-report-draft.md` / `.docx` 均为 DRAFT；未转 PDF；未核 12pt TNR / 双倍行距 / 1 英寸 / APA / ≤20 页 | ❌ 未做 |
| A11 命名 | 三个文件名均不符合 `CSI405_StudentID_StudentName_*` | ❌ 未做 |
| B2 Topic approval | 仓库内无 Module Leader 批准记录 | ❓ 需向用户确认（可能在邮件里） |
| B7 Evaluation 七步 | 第 1–3 步成文，第 4–7 步未执行 | ❌ 缺 4 步 |

### 2.1 三处“规范 ↔ 自有文档”冲突（必须先纠正认知）

1. **页数**：PDF P2 明文 **≤20 pages (including the reference list)**；`项目计划_W7-W13.md` 多处写成 **≤15 页**（§1 表格、C6、W13）。按 15 页执行会无谓压缩 §5。
2. **演示时长**：PDF P4 明文 **10-minute demo (30 分)**；计划 D8 / W13 写成 **3 分钟演示脚本**。按 3 分钟准备会严重不足。
3. **AI 路线**：计划 §2.1 第 1 条写「报告只能声称 Rule-based + Retrieval 两条路线」—— 那是**小组项目阶段的架构基线**。个人项目已扩展为三层读取 + 真实云端模型，属于预期内演进，不是偏差（见 §2.3、G2）。

### 2.2 草稿仍停留在小组项目阶段（要升级，不是纠错）

草稿 §4.1 写：

> "The system is a browser application with **no server component** … so the application runs entirely on the user's machine and **no requirement text is transmitted anywhere**."

草稿 §4.5 写「Two routes are implemented」「An on-device model … was designed for but **not shipped**」，§4.3 写四步 Describe / Review / Plan / Save。这些都准确描述了**小组项目阶段**的系统。

当前个人项目已经在此基础上改进：`vite.config.ts` 在 dev/preview 提供同源 `/api/analyse-email` 代理，把清洗后的文本转发给 GLM-4-Flash；创建流程仍是四步，但第 2 步由「Review（检查读取结果）」换成「Framework（审阅可编辑任务框架）」，legacy Review 路径仍保留，两者共享指示器第 2 格；状态改为行内一步完成；另加进度条、二次确认、字段级校验与六类交互动效。

**这不是「报告写错了」，也不是「必须回退到小组项目的描述」。** 规范 P3 明确要求在前一个 group project 的基础上 design / implement / evaluate，并按 **originality and innovation** 评分，所以差异本身就是个人项目的成果。真正需要做的只有两件事：

1. 把报告升级为**个人项目版本**，如实描述你最终提交时那套架构；
2. 把这些差异**显式写成改进**（小组项目是什么 → 改成什么 → 为什么改 → 对应哪条设计原则或哪次走查发现），这样它们同时支撑 C3 Design (4)、C5 System (11)、C7 Results (4) 与 B3 原创性。

唯一保留的底线：报告里每一句关于系统的描述都要能在**最终提交的代码**里找到对应 —— Page 5 的学术诚信约束针对的是「陈述与提交物不符」，从来不是「与前一阶段不同」。后端与服务器同样可以改变（见 §2.4）。


### 2.3 个人项目相对小组项目的改进清单（可直接写进报告）

这张表就是「进一步改进」的论据，建议放在 §1.5 或新增 §4.0，并在 §6.1 回扣一次。

| 小组项目基线 | 个人项目改进 | 为什么改 | 对应评分点 |
|---|---|---|---|
| 规则引擎 + 检索两条路线，无第三方模型 | 降噪 / 模板 / 读取三层；接入真实 GLM-4-Flash 生成严格 JSON 框架，同语言约束，失败自动降级 | 断句不能理解意图；模型可选、可解释、可回退 | C5 System 11、B3 原创性 |
| 四步 Describe → Review → Plan → Save | 四步结构不变；第 2 步改为 **Framework**（目标 / 主要步骤 / 预期结果 / 待确认项），4/4 分区门禁，确认后才创建任务；legacy Review 仍可达 | 从「切句」升级为「先理解、再确认、后执行」，落实错误预防与可解释性 | C3 Design 4、C5 System 11 |
| 打开任务面板 → 切分区 → 改状态 → 保存（4+ 次） | 项目计划行内一步改状态，配合 toast、`n/total done`、进度与瓶颈即时重算 | 最高频操作不该藏在最少用的面板里 | C3、C5 |
| 等待时只有按钮文字变化 | 四真实阶段的进度条 + 耗时秒数 + 降级说明 | 可见性：长等待不能看起来像卡死 | C3、C5 |
| 无二次确认、报错只在顶部 | Start over 二次确认、字段级红框 + 自动定位、输入不足醒目提示 | 预防优于报错，避免不可撤销的数据丢失 | C3 Design 4 |
| 静态控件 | 六类交互动效（按压回弹 / 弹性开关 / 跟手波纹 / 点赞 / 复选框 / 磁吸），弹簧参数可复现 | 让状态变化可见而非靠推断 | C5 交互技术 |
| 纯前端、`no server`、数据不出本机 | 可选同源模型代理（默认离线）；**架构可继续演进到真实后端**（§2.4） | 小组项目的边界不是个人项目的约束 | C5、C7 |
| 中文 CW2 手册 | 英文 Gallery 用户手册 + abstract + 图片/视频 + 应用包 | A2 要求 report 与 summary 用英文 | C8 D3 10 |

### 2.4 后端与服务器：允许改变，两条路径

规范 P3 的 Implementation 只说「any appropriate IDE and programming language according to the specific case」，**没有限制架构**；所以引入后端完全合规，而且能直接解决草稿 §6.2 里最大的一条局限（协作是单浏览器模拟）。

| | 路径 A：沿用现状（前端 + 可选同源代理） | 路径 B：引入真实轻量后端 |
|---|---|---|
| 形态 | 浏览器应用 + localStorage；模型代理只存在于 Vite dev/preview | Node/Express（或云托管 BaaS）+ 持久库，账号与任务落到服务端，支持多端/多人 |
| 报告写法 | 「默认离线可用；配置 key 时启用可选模型层，界面标明来源」 | 「client–server 架构，服务端负责持久化、鉴权与模型密钥；离线时降级为只读/本地草稿」 |
| 收益 | 断网可跑、源码包简单、12/13 前风险最低 | 协作不再是模拟；清浏览器不再丢数据；`§6.2` 最大局限变成已解决项，是原创性论据 |
| 代价 | 仍需在 §6.2 如实写「协作是模拟」为局限 | demo 需在线可跑（或保留离线降级）、源码包多一个服务与编译说明、§5.5 apparatus 要改、时间线紧 |
| 对评分的影响 | 把改进写透即可拿满 C5，不冒进度风险 | 额外支撑 B3 原创性与 C7 未来改进，但挤占 G1 用户研究的时间 |

**本文件采用的判断：路径 A。** 理由有三条：Evaluation (17/50) 目前执行 0%，是唯一确定的大缺口；12/13 截止不足四周，而 B 会同时改动 demo 的断网演练、源码包结构、§5.5 apparatus 和 §4 全章；A 已经能把 §2.3 的改进写透并拿满 C5，不会引入新的进度风险。因此系统架构保持现状，**B 作为 §6.2 的 future work 写进报告**（「引入轻量服务端以持久化并支持真实协作」），这同时也是 C7「what can be improved in future」的现成内容。

---

## 3. 仍缺失的部分与可执行方案

> 排序按「分值 × 紧迫度」。每项给出：缺失证据 → 影响 → 具体动作 → 验收标准。

### G1 — 用户研究完全没有执行（C6 / 17 分，B7 第 4–7 步）

**证据**：§5.4 / §5.9 / §5.10 / §5.11 为占位符；`find` 全仓库无 consent / SUS / questionnaire / 原始记录 / 结果表 / 转录文件。
**影响**：报告 50 分里最大的 17 分基本丢光；且 Page 5 明令禁止编造数据。

**方案（按会话可执行的顺序）**：
1. 先把 §5 的**工具材料落成独立文件**（放在 `IP/study/`）：
   - `information_sheet.md`（研究目的、时长 45 min、可随时退出、数据匿名化）
   - `consent_form.md`（签字栏 + 编号，参与者只以 P01… 出现）
   - `task_scenarios.md`（把 §5.6 的 T1–T4 逐字印成卡片，保持「只给目标不给步骤」）
   - `post_task_questionnaire.md`（ease / confidence / felt control，5 点量表 + 一题开放）
   - `sus.md`（标准 SUS 10 题，注明反向计分）
   - `interview_schedule.md`（§5.8 第 6 步的三问 + 追问）
   - `session_log.csv`（列：`pid, task, order, completion, time_s, wrong_turns, deadline_correct, noticed_readout, edited_step, tried_disabled_dep, sus_total`）
2. 按 §5.8 执行 **8–10 场**会话（每场 45 min，顺序平衡，录屏 + 出声思维音频 + 当场填 log，**不隔夜补**）。
3. 数据整理：SUS 按标准算法算每人总分；完成率/错误转向报频数；用时报**中位数 + 四分位距**（样本小，不做推断检验，并在 §5.9 明确写出理由）；出声思维按 R1–R4 + 一个开放类编码，每类留 1–2 条匿名引语。
4. 回填 §5.4（人数、年龄区间、是否学生、招募方式、伦理）、§5.9（实际分析与为何不用推断检验）、§5.10（ demographics 表 / 各场景完成率与用时 / 抽取准确率 / 修改率 / SUS / 主题引语）、§5.11（逐条回应 RQ1–RQ6，负面结果照写，并写出「应该改什么」）。
5. 同步改 §6.2：把局限按**实际数据**重写（样本构成、单浏览器模拟协作、种子档案、观察者效应）。

**验收**：全文无 `<...>` 占位符；每个 RQ 都有对应结果；每条数字都能指回 `session_log.csv` 的一行；没有出现未观察的结果。

---

### G2 — 把报告升级为个人项目版本 ✅ 已执行（C3 / C5 / C7 的加分项，而非纠错）

**证据**：见 §2.2；草稿 §4.1 / §4.3 / §4.4 / §4.5 / §4.7 描述的仍是小组项目阶段的系统。与小组项目有出入**是允许的、也是应该的**（P3 明确要求在 group project 基础上改进，并按 originality and innovation 评分）。

**影响（和上一版判断相反）**：若照搬小组项目描述，评分者看不出个人项目做了什么，会白丢 Design 4 / System 11 / Results 4；把这些差异写成改进，反而三处同时得分。唯一风险只剩「报告描述与最终提交代码不符」—— 这是学术诚信的底线，与「和前一阶段不同」无关。

**方案**：
1. 先在 §1.5 或新增 §4.0 放一张「小组项目 → 个人项目」对照表，直接用 §2.3 的九行；每行写清「原来是什么 / 改成什么 / 为什么改 / 对应哪条原则或哪次走查发现」。
2. **§4.1**：按你最终选定的架构写。路径 A 就写「浏览器应用 + 仅存在于 dev/preview 的可选同源模型代理，默认离线可用；配置 key 时清洗后的文本发往第三方端点，界面标明来源」；路径 B 就写「client–server，服务端负责持久化与密钥」。不必保留 `no server`，也不必保留「数据不外传」。
3. **§4.3**：保留四步表，把第 2 行从 Review 改写为 Framework（与 legacy Review 互为替代、共享指示器第 2 格），写清「模型先理解 → 产出可编辑的任务框架（目标 / 主要步骤 / 预期结果 / 待确认项）→ 用户确认后才生成任务」，并说明 4/4 分区浏览门禁、字段级校验、Start over 二次确认的设计理由（错误预防原则）。
4. **§4.5**：把「Two routes」改为「Three routes」，第三条写 GLM-4-Flash：输入是降噪后的文本、模板命中作为先验、输出严格 JSON 框架、同语言约束、失败自动回落到离线读取器与模板库；删掉「on-device model … not shipped」这类与已上线云端路线混淆的表述。补一句诚实边界：原型级网关，无重试 / 无用量核算 / 静态部署回退离线。
5. **§4.4**：状态控件位置改为 Personal 项目计划行；补进度条（4 个真实阶段：清理 / 模板 / 离线 / 模型，75% 后靠耗时与光泽表示等待）与「完成后 toast + n/total done + 瓶颈排除已完成项」。
6. **§4.7 / §6.2**：按 §2.4 所选路径重写边界。走 A 仍写「协作是单浏览器模拟」；走 B 则改写为已解决的改进，并把清浏览器丢数据一并消掉。
7. **§2.2 / §6.1**：把新增的错误预防实例（框架确认门禁、字段级红框定位、Start over 二次确认、输入不足提示）补进「预防优于报错」，并在结论里回扣 §2.3 的改进表。
8. 全篇核对 `no server` / `no requirement text` / `Two routes` / `not shipped`；`four steps` 仍成立，但第 2 步必须写成 Framework 而非旧 Review。

**验收**：报告每一句系统描述都能在最终提交的 `src/`（以及若采用 B 的后端）里找到对应；同时 §1.5/§4.0 明确列出相对小组项目的改进，且每条都能指回一次设计决策或走查发现。

**执行结果（2026-11-16）**：`docs/course/ip-report-draft.md` 与同名 `.docx` 已同步更新，改动为：
- 新增 **§4.0 What changed from the group project**（Table 4.1，八行改进对照）；
- **§4.1 / §4.2 / §4.3 / §4.4 / §4.5 / §4.6 / §4.7** 全部按当前代码重写：可选同源模型代理与三态降级、四步流程（第 2 步 Framework 与 legacy Review 互为替代）、三条读取路线、四真实阶段进度条、行内状态与结果反馈、六类弹簧动效参数、原型级边界；
- **§1.3 / §1.5 / §2.2 / §2.4** 补可解释性与四个错误预防实例；**§5.2 RQ5 / §5.5 / §5.6 / §5.7** 校准为框架流程措辞；**§6.1 / §6.2** 回扣改进并把轻量服务端写为 future work；
- `no server component` / `no requirement text is transmitted anywhere` / `Two routes` / `not shipped` 四类旧陈述已全部清除；**§5.4 / §5.9 / §5.10 / §5.11 的占位符原样保留**，未填任何未经观察的数据；Acknowledgements 按用户要求保持原样。
- 核对中发现并纠正了本文件此前的**「五步流程」误述**：指示器与创建流程均为四步，`framework` 与 legacy `review` 共享第 2 格、互为替代路径（依据 `src/state/projectStore.ts` 的 `FlowStep` 与 `NewTaskFlow.tsx` 的 `STEPS`）。

---

### G3 — 报告终稿与格式（A10 / A11，影响 C2–C7 全部）

**证据**：仅 `.md` + `.docx` DRAFT；无 PDF；`<student id>` / `<student name>` 占位；References 段自带「Verify every entry」提示；未核排版。

**方案**：
1. 填 Student ID / Name（同时决定后面所有文件名）。
2. 按 G1、G2 改完内容后，**先按 20 页上限核算**（不是 15 页）：12pt TNR、双倍行距、1 英寸边距、APA。若超页，压缩 §1 与 §3，**不要动 §5**。
3. 逐条打开核对 8 条参考文献（作者、年份、卷期页码、出版社），补上 §2 用到的 Nielsen / Norman 与 §5 方法来源的引用。
4. 导出 `CSI405_<ID>_<Name>_Report.pdf`，用 PDF 阅读器确认页数（含参考文献 ≤20）、字体、行距。
5. 删除报告中所有 `<...>` 占位符与「to be completed」提示语。

**验收**：PDF 页数 ≤20；全篇无占位符；APA 格式一致；与 `IP/..._DRAFT.md` 的版本关系清楚（终稿为准）。

---

### G4 — D3 Summary 包（10 分）

**证据**：无 abstract 文件、无图片/视频、无 final application 打包、无 zip；现有手册是中文、标注 CW2、描述旧流程。

**方案**：
1. 新建 `IP/gallery/abstract.md`：150–200 词英文，一句话问题 + 系统 + 创新点 + 评估结果一句话。
2. 挑 **2 张**图片：`qa/shot/framework/english-framework.png`（模型生成的可编辑框架）与 `qa/shot/progress/01-analysis-in-flight.png`（进度反馈）；或改为 1 图 + 1 段 demo 视频（与 G5 共用）。复制到 `IP/gallery/`。
3. **final application**：`pnpm build` 后把 `dist/` 打包进 zip（并在摘要里写明「离线打开 `dist/index.html` 可用；模型功能需 `pnpm dev` + `.env.local`」）。
4. **users' manual 出英文版**：把 `docs/manual/user-manual.md` 按当前四步流程（第 2 步为可编辑框架）重写为 `IP/gallery/users_manual_EN.md`，去掉「CW2 / 纸质原型的可交互版本」抬头，改成 Individual Project；同步更新 `.docx`。
5. 打包 `CSI405_<ID>_<Name>_Summary.zip`，内含 `abstract.md`、`users_manual_EN.md`、`images/`、`app/`（dist）、`README_gallery.txt`。

**验收**：zip 内四类内容齐全；手册英文且与当前界面逐字对应；图片能打开；abstract 无中文。

---

### G5 — D1 演示（30 分）

**证据**：无脚本、无录制；计划误写 3 分钟。
**方案**：直接用本文件 §5 的 10 分钟脚本；拍摄要点见 §5.1 / §5.2。**验收**：断网状态下完整走通一次；录制成片时长 9:40–10:00；四个 R 都出现。

---

### G6 — D4 源码包（10 分）

**证据**：无 zip；编译说明散在 README；`.env.local` 含真实 key。
**方案**：
1. 新建 `IP/COMPILE.md`（英文）：环境要求（Node / pnpm）、`pnpm install` → `pnpm dev` → `pnpm build` → `pnpm preview`、`pnpm test` / `pnpm check`、演示账号表、`127.0.0.1` 而非 `localhost` 的说明、`.npmrc` 代理两条需删、模型可选配置（只写变量名，**不放 key**）。
2. 打包 `CSI405_<ID>_<Name>_Sourcecode.zip`：**包含** `src/`、`qa/`、`public/`、`index.html`、`package.json`、`pnpm-lock.yaml`、`tsconfig*.json`、`vite.config.ts`、`.env.example`、`README.md`、`IP/COMPILE.md`；**排除** `node_modules/`、`dist/`、`.env.local`、`*.tsbuildinfo`、`.workbuddy/`。
3. 打包前后各做一次干净环境验证（解压到临时目录 → `pnpm install && pnpm build && pnpm test`）。

**验收**：zip 内 grep 不到真实 key；解压后能编译；`COMPILE.md` 的命令逐条可跑。

---

### G7 — 原型截图（C4 / 6 分的明文要求）

**证据**：§3.1 说七屏手绘原型，但仓库 90 张 png 全是系统界面截图，无纸原型照片。
**方案**：把 CW2 阶段的七张纸原型拍照或扫描，命名 `IP/prototypes/p1_day_timeline.jpg` … `p7_team_map.jpg`；在 §3.1 的表格后插入 2–3 张（其余放附录），每张配一句「这一屏用来回答什么」；§3.3 五条发现各配一张「改前 / 改后」对照（改后用系统截图）。若原件已遗失，如实重画最低限度草图并注明「reconstructed from the CW2 record」，**不要冒充原始照片**。

**验收**：§3 至少 2 张原型图 + 图题；每条改进有可见对照。

---

### G8 — 计划文档的两处规范错误

**方案**：把 `docs/course/project-plan-w7-w13.md` 中「≤15 页」全部改成 **≤20 页**（§1 表格、C6、W13 G5 附近），「3 分钟演示脚本」改成 **10-minute demo**，并在文件头加一行「规范基线：2026/27 S1 Individual Project Paper, Page 2 & 4」。**验收**：全文搜不到 15 页 / 3 分钟演示的表述。

---

### G9 — Module Leader 题目批准（B2）

**方案**：确认是否已有邮件/表单批准（很可能在邮箱里，不在仓库）。若有，把批准截图或邮件要点存为 `IP/topic_approval.md`（注明日期与批准人角色，不贴隐私信息），并在 §1.5 用一句话说明题目已获批准；若没有，**尽快发邮件确认并保留回执**。

---

### G10 — 用户手册与实现脱节（并入 G4，但单独列以便追踪）

**证据**：`docs/manual/user-manual.md` 第 0 节仍写「选示例要求 → 点理解需求 → 看截止日期 → 点生成计划」，而当前是「粘贴真实邮件 → 理解并生成任务框架 → 四区块编辑 + 4/4 门禁 → 按此框架继续 → 计划 → 创建项目」；且手册是中文，而 A2 要求 report 与 summary 用英文。
**方案**：按 G4 第 4 步重写；同时把根目录 `docs/manual/user-manual.md` 与 `docs/manual/eventflow-user-manual.docx` 标为 superseded 或同步更新，避免提交时出现两个互相矛盾的手册。

---

### G11 — 提交时间线与迟到风险（A4 / A5）

**方案**：把 12/11（演示）与 12/13 23:59（其余）作为硬节点倒排；G1 的用户研究必须在 11/29 前完成（与计划 W11 一致）；12/11 前完成 G5 的录制与彩排；**提前 48 小时**提交，避开 Page 5 的迟到扣分。

---

### G12 — 学术诚信边界（Page 5–6，非 AI disclosure）

**方案**：G1 的数据必须来自真实会话，阴性结果照写；报告写作阶段由本人完成并保持可追溯；参考文献逐条核实（G3 第 3 步）。这条不是「缺失项」，而是执行 G1–G3 时的约束，列在此处防止被遗漏。

---

## 4. Demo 要求与评分关注点

### 4.1 明文要求（PDF Page 4）

> **D1. Demonstration – 30 marks. You need to present your work by doing a 10-minute demo.**

硬约束只有两条：**10 分钟**、**现场/录制演示作品**。文档**没有**给出 D1 的细分 rubric（对比 D2 有逐项分值表），所以下面的评分关注点是**从整份规范推断**，不是原文。

### 4.2 评分关注点（推断，按可信度排序）

| 关注点 | 依据 | 演示里怎么拿分 |
|---|---|---|
| **10 分钟时间控制** | P4 明文；超时即失分 | 严格按 §5 时间轴，9:40 收尾，留 20 秒缓冲；排练时计时 |
| **原创性与创新**，而非技术复杂度 | P3：「assessed on originality and innovation; technical complexity alone will not result in a higher mark」 | 重点讲「先出可编辑框架、确认后才执行」这一交互决策，而不是罗列用了多少技术；明确说「模型只是可选的一层，降噪与模板始终参与」 |
| **Interface + interaction techniques**（C5 的演示版） | P4 System 11 分 | 必须 live 展示四页面、创建全流程、就地编辑、依赖图、可行性判断；讲清每个交互**为什么**这样设计 |
| **设计原则被应用而非被引用**（C3） | P4 Design 4 分 | 边操作边点名：可见性（状态由数据算出）、预防优于报错（4/4 门禁、红框定位、二次确认）、可解释性（框架来源标注） |
| **原型与走查的闭环**（C4） | P4 Prototypes 6 分 | 用 40 秒讲「纸原型暴露了什么 → 因此改了什么」，最好有改前/改后对照 |
| **评估真的做过**（C6 的最大权重） | P4 Evaluation 17 分 | 留 60 秒讲方法 + **真实结果数字** + 局限；这是 30 分演示里最容易被追问的部分 |
| **四类用户 / R1–R4 全覆盖** | P3 + 草稿 §1 | 每个 R 至少一次可指认的画面，不要只演示一条创建流程 |
| **可运行性与诚实边界** | P3 / C5 / Page 5 | 按 §2.4 选定的架构如实说明；走 A 则断网可跑并说明单浏览器协作，走 B 则演示服务端协作与离线降级，不夸大 |
| **能被提问** | 演示通常含 viva | 结尾预告 3 个可能被问的点（为何用免费模型、样本量为何这么小、为何不用嵌入相似度） |

### 4.3 10 分钟必须出现的画面清单（自检用）

- [ ] 登录 + 四个演示账号（不解释权限细节）
- [ ] 粘贴**真实**邮件（不是示例按钮），带信头 / 签名 / 免责声明
- [ ] 分析进度条：4 个阶段、模板命中、耗时秒数
- [ ] 模型生成的**可编辑框架**：目标 / 主要步骤 / 预期结果 / 待确认项（四块都露面）
- [ ] 编辑框架 → 4/4 分区门禁 → 确认 → 计划
- [ ] 可行性判断 + 就地编辑 + 保存后 toast / n done
- [ ] Home（R1 今日跨项目时间线）
- [ ] History / 历史任务复用（R2）
- [ ] Team → Tasks 依赖图 + 链路高亮（R3）
- [ ] Team → Overview 进度与风险（R4）
- [ ] 一处错误预防（禁用依赖环 / 不可能日期 / 空目标红框）
- [ ] 纸原型或走查画面 1 张
- [ ] 评估结果数字（至少完成率、SUS 中位数、一条引语）
- [ ] 局限与未来改进各一句

---

## 5. 视频拍摄脚本（总时长 10:00 / 600 秒）

> 形式建议：**全屏录屏为主 + 少量画中画口播**；英文旁白（与报告语言一致），中文字幕可选；16:9、1920×1080、30fps；系统界面保持英文。
> 每段给出：时间码 / 镜头 / 展示内容 / 讲解要点 / 可直接念的英文 VO（逐字稿）。

### 5.0 时间轴总表

| # | 时间码 | 时长 | 段落 | 对应评分点 |
|---|---|---|---|---|
| S1 | 0:00–0:30 | 0:30 | 开场与问题陈述 | Introduction |
| S2 | 0:30–1:10 | 0:40 | 动机、四类用户、R1–R4 | Introduction 8 |
| S3 | 1:10–1:50 | 0:40 | 纸原型与走查发现 | Prototypes 6 |
| S4 | 1:50–2:20 | 0:30 | 设计原则与可解释性 | Design 4 |
| S5 | 2:20–3:00 | 0:40 | 系统总览、登录、四页导航 | System 11 |
| S6 | 3:00–5:10 | 2:10 | 核心流程 live demo（创建 → 框架 → 计划 → 保存） | System 11 / 创新 |
| S7 | 5:10–6:20 | 1:10 | R1 今日时间线 + R2 历史复用 | Introduction / System |
| S8 | 6:20–7:30 | 1:10 | R3 依赖图 + R4 进度风险 | System 11 |
| S9 | 7:30–8:10 | 0:40 | 交互细节、错误预防、动效 | Design / System |
| S10 | 8:10–9:10 | 1:00 | 评估：方法 + 真实结果 + 局限 | Evaluation 17 |
| S11 | 9:10–9:40 | 0:30 | 结果讨论与未来改进 | Results 4 |
| S12 | 9:40–10:00 | 0:20 | 收尾与提问引导 | — |
| | **合计** | **10:00** | | |

---

### S1 · 0:00–0:30（30s）开场与问题陈述

- **镜头**：全屏标题卡（EventFlow / CSI405 Individual Project / Student ID + Name），0:08 淡出切到一张「一封邮件 + 一个空白日历」的静态对比图；0:20 切回录屏桌面。
- **展示内容**：标题卡、问题示意（邮件里只有 goal 和 deadline，没有 steps）。
- **讲解要点**：一句话点题 —— 计划失败不是因为没目标，而是目标没带来步骤；不要提技术栈。
- **English VO**：
  > "This is EventFlow, an interactive system for turning a stated requirement into a plan you can actually start. The problem it addresses is simple: a brief or an email gives you a goal and a deadline, but almost never the sequence of steps between them. That gap is where plans get lost. In the next ten minutes I'll show the system, the design decisions behind it, and what a user study found."

---

### S2 · 0:30–1:10（40s）动机、四类用户、R1–R4

- **镜头**：录屏 + 右侧信息条（四行 persona）；0:50 切一张四象限表格（R1–R4 与对应 persona）。可用 PPT 静帧，不操作界面。
- **展示内容**：四个 representative users（Jiawen / Xinyu / Nayun / Jiale）与 R1–R4 映射表；说明这些是设计用 persona，不是评估参与者。
- **讲解要点**：强调需求来自小组项目的访谈与纸原型；把「presenting and delving into data」落到「跨项目的一天 / 项目进度 / 依赖关系」这些数据上。
- **English VO**：
  > "The group project identified four kinds of user. The task executor needs today across every project; the workflow optimizer wants to reuse a plan instead of rebuilding it; the collaborative member needs to know what is theirs and whether it can start; the coordinator needs progress and risk. These became requirements R1 to R4. They are personas used throughout design — the evaluation participants are a different group, and I'll come back to them."

---

### S3 · 1:10–1:50（40s）纸原型与走查发现

- **镜头**：纸原型照片 2 张（各 8s）→ 一张「改前 / 改后」对照（依赖箭头画在底纸上 vs 系统按数据计算）→ 回到录屏。
- **展示内容**：七屏手绘原型；三 pass 走查（组内演练 / 录像回放 / 按 R1–R4 复核）；一张对照图。
- **讲解要点**：必须讲「因此改了什么」，而不是只讲过程；挑最有说服力的一条 —— 箭头画在纸上不会跟着卡片动，所以实现里依赖由任务数据每次重算；再补一句 full-page overlay 遮住导航导致改成小尺寸偏移浮层。
- **English VO**：
  > "We started with seven paper screens and ran a three-pass walk-through. The most useful failure came from the paper itself: dependencies were drawn on the base sheet, so once a card moved, the arrows no longer described the table. A digital prototype would have quietly redrawn them and hidden the flaw. In the implemented system the map is computed from the task data every time, so arrows cannot disagree with cards. Two other changes — smaller overlays so navigation stays visible, and reuse moved to the point where the requirement is read — came from the same sessions."

---

### S4 · 1:50–2:20（30s）设计原则与可解释性

- **镜头**：三行原则静帧（Visibility / Error prevention / Explainability），每行 8s；右侧小图标指示稍后会在界面哪里出现。
- **展示内容**：原则 → 界面位置的一一对应。
- **讲解要点**：重点讲「为什么用」：四个需求本质都是状态问题，所以状态由数据算出而不是存出来；核心动作是推断，所以用户必须能看到推断依据。明确说技术复杂度不是卖点。
- **English VO**：
  > "Three principles drove the design. All four requirements are really questions about status, so every figure is computed from the task list at render time — there is no hand-maintained number that can drift. Preventable errors are prevented and explained, not reported afterwards. And because the core action is inferring a plan from text, the system has to show what it inferred and why; the similarity score is deliberately a transparent weighted sum rather than an opaque embedding distance."

---

### S5 · 2:20–3:00（40s）系统总览、登录、四页导航

- **镜头**：全屏录屏，鼠标依次点 Home / Personal / Team / History；0:35 停留在 Home。
- **展示内容**：登录页 → `jiawen / flow2026` → 侧栏（日期、任务数、项目进度）→ 四个页面各停 5s。
- **讲解要点**：按 §2.4 最终选定的架构讲一句，再讲一句边界。走 A 说「默认离线 + 可选模型层，协作是单浏览器模拟」；走 B 说「client–server，服务端持久化 + 离线降级」。**这里描述的是个人项目改进后的系统，不必与小组项目一致**。
- **English VO**：
  > "The system is a browser application with all state in one store and persisted locally. It runs offline by default; when a key is configured, a same-origin proxy adds an optional model layer, and the interface always names which reader produced the result. Four pages sit behind a navigation column that never changes. One boundary worth stating now: there is no application server, so collaboration is simulated by switching the signed-in person rather than by two people editing at once."
  >
  > *若采用 §2.4 路径 B，把最后一句换成：* "A lightweight server now owns persistence and the model key, so two people can work on the same project; the client keeps a local draft when the connection is lost."


---

### S6 · 3:00–5:10（130s）核心流程 live demo ★重点段

分六个子镜头，务必一镜到底不剪辑，让「先理解、再确认、后执行」的顺序可见。

| 子段 | 时间 | 镜头 / 展示内容 | 讲解要点 |
|---|---|---|---|
| S6a | 3:00–3:25 | 点 `Create a new task`，粘贴一封**真实英文邮件**（含 From/Subject、Hi team、签名、`--` 免责声明、两个日期） | 强调输入不是示例文本；指出噪声会被先清掉 |
| S6b | 3:25–3:50 | 点 `Understand & build a framework`；**停在进度条上** 2–3 秒 | 指四个真实阶段、75% 后靠耗时与光泽表示等待、`Template matched: presentation`；说明降噪与模板在任何情况下都参与 |
| S6c | 3:50–4:25 | 框架页：依次给 01 目标 / 02 主要步骤 / 03 预期结果 / 04 待确认项特写 | 讲这是**理解**不是断句：动作短语、可核对交付物、真正缺失的待确认项；现场改目标、给一步加前缀、加一条预期结果 |
| S6d | 4:25–4:45 | 4 个分区锚点、页脚 `Review all 4 sections to continue (3/4)`、按钮禁用 → 点 04 → 4/4 解锁 → 点 `Use this framework` | 讲「确认前不创建任何任务」；顺带演示清空目标 → 红框 + 自动定位 + 聚焦 → 填回 |
| S6e | 4:45–5:00 | 计划页：5 条步骤、可行性 `The time looks sufficient`、就地编辑一行 | 讲排期是自动给的可改值、为什么用句子而不是红绿色、依赖链 |
| S6f | 5:00–5:10 | `Continue` → `Create project with N tasks` → 保存 → toast + 项目详情 | 讲按钮文案与实际结果一致；保存是最后一步 |

- **English VO（按子段连念）**：
  > "I'll paste a real email — headers, greeting, signature, a disclaimer and two dates. The reader first removes that structural noise, then matches the built-in template library, then asks the model to understand the message. Notice the progress bar: four real stages, and while the model is thinking the fill honestly stays at seventy-five percent with a live timer.
  > What comes back is not a list of split sentences. It is an editable framework: a goal, short actionable steps, checkable outcomes, and only the questions this particular mail left open. Everything here can be changed. I'll edit the goal, rename a step and add an outcome.
  > Nothing has been created yet. The fourth section sits below the fold, so the confirm button stays locked until all four sections have been reviewed. If I clear the goal, the error marks the field and brings it into view rather than just showing a banner.
  > Only now do tasks exist. The feasibility check says whether the plan fits, in a sentence with its assumptions stated, and every step can still be edited inline. Saving is the last decision, and the button says exactly what it will create."

---

### S7 · 5:10–6:20（70s）R1 今日时间线 + R2 历史复用

- **镜头**：5:10 切 Home，指认「今天」跨 4 个项目的任务与行内状态控件（5:10–5:45）；5:45 打开创建对话框，展示从粘贴文本触发的历史项目推荐 / History 页面与 `Use this task`（5:45–6:20）。
- **展示内容**：Home 一天时间线（按开始时间排序）、行内改 Done 后 toast 与 `n/total done`、History 表与相似度理由。
- **讲解要点**：R1 的核心是「一天不认项目边界」；R2 的核心是「不用想起去找，系统从你粘贴的内容里把相似计划推给你」；点明阈值是在这个小语料上校准的、只断言分离不断言准确率。
- **English VO**：
  > "R1 is Home: one day assembled from several projects, ordered by time. Marking a task done is one action on the row itself, and the progress and completion count update immediately. R2 is reuse. The difficulty is not building a plan, it is remembering one already exists, so the system offers a matching past project from the text you just pasted, with the shared words stated. The threshold was calibrated against this corpus: the tests assert that a genuinely similar brief matches and an unrelated one finds nothing — they do not claim a general accuracy figure."

---

### S8 · 6:20–7:30（70s）R3 依赖图 + R4 进度风险

- **镜头**：6:20 Team → Tasks，点一个任务卡片，链路高亮、其余淡出（6:20–6:55）；6:55 Team → Overview，逐项指认五个数字、进度条、状态分布、风险面板（6:55–7:30）。
- **展示内容**：SVG 依赖图按深度分列、点击追溯整条链；Overview 的 computed counts、bottleneck 命名、排除已完成任务的 ready-to-start。
- **讲解要点**：R3「我拥有什么、能开工吗」；R4「能否按时完成、最大风险是什么」；强调所有数字从任务列表实时推导；瓶颈不再把已完成任务算进去。
- **English VO**：
  > "For the collaborative member, the dependency map lays tasks out by depth. Clicking one traces its whole chain and dims everything else, so 'what am I waiting for' is a single click. For the coordinator, the overview reports computed counts, progress and a named bottleneck. All of it is derived from the task list at render time, which is why finishing a task immediately changes the bottleneck and the ready-to-start list."

---

### S9 · 7:30–8:10（40s）交互细节、错误预防、动效

- **镜头**：快速三连（每段约 12s）：① 尝试勾选会形成环的依赖 → 选项禁用且有说明；② 输入一个不存在的日期 → 被拒绝并列出；③ 几个按钮的按压回弹 / 波纹 / 复选框描边动画，慢放一次。
- **展示内容**：三个错误预防实例 + 本轮新增的六类交互动效（按压回弹、弹性开关、跟手波纹、点赞反馈、复选框描边、磁吸）。
- **讲解要点**：把动效定位为「状态可感知」而非装饰 —— 按压回弹确认点击被接收、波纹指出点击位置、复选框描边让勾选可见；一句话带过参数不必念数值。
- **English VO**：
  > "Three error-prevention behaviours are worth seeing: an option that would create a dependency cycle is unavailable and explained; a date that does not exist is rejected rather than silently rolled into the next month; and a blank framework field is marked and focused. The motion in the interface serves the same visibility principle — press feedback confirms the click, the ripple shows where it landed, and the checkbox draws its tick so the state change is visible rather than inferred."

---

### S10 · 8:10–9:10（60s）评估：方法 + 真实结果 + 局限 ★第二大重点

- **镜头**：8:10 方法静帧（within-subjects / 4 scenarios / 45 min / 8–10 participants / counterbalanced）；8:30 结果表（完成率、用时中位数与 IQR、错误转向、抽取准确率、修改率、SUS）；8:50 一条匿名引语 + 局限三条。
- **展示内容**：**必须填 G1 采集到的真实数字**，不要放占位符；SUS 报中位数；明确写「样本量不支持推断检验，故只报描述统计」。
- **讲解要点**：goal / RQ / participants / apparatus / procedure 五要素各一句；结果逐条回应 RQ1–R6；阴性结果照讲；局限（样本、单浏览器协作、种子档案、观察者效应）。
- **English VO（模板，方括号处填真实数据）**：
  > "The study asked whether each of the four users could answer the question their requirement came from, and whether people actually check and correct what the system inferred. It was a within-subjects, mixed-method design: [N] participants, four goal-written scenarios counterbalanced across a forty-five minute session, with think-aloud, task performance, a post-task questionnaire and the System Usability Scale.
  > Completion was [x] of [n] without help; median time on task was [x] seconds with an interquartile range of [x]. [x] participants corrected the extracted deadline and [x] edited at least one generated step. The median SUS score was [x]. At this sample size I report descriptive statistics only and say so explicitly rather than running an inferential test. One participant said, '[anonymised quotation]'.
  > The limits are the sample, collaboration being simulated in one browser, a seeded archive rather than months of real use, and the observer effect."

---

### S11 · 9:10–9:40（30s）结果讨论与未来改进

- **镜头**：回到系统主界面，右下角三条改进静帧。
- **展示内容**：一句话总结做了什么；三条改进（时间冲突校验、键盘可达的依赖列表、跨浏览器持久化）。
- **讲解要点**：诚实收束，不夸大；把「模型是可选、原型级」再说一次。
- **English VO**：
  > "The system now takes a real pasted message, explains what it understood, and lets the user confirm an editable framework before any task exists. The model is one optional layer with a visible fallback, not the whole system. Three improvements come next: refusing a slot where the owner is already booked, a keyboard-reachable list equivalent of the dependency map, and persistence that survives a cleared browser."

---

### S12 · 9:40–10:00（20s）收尾与提问引导

- **镜头**：标题卡 + 三个可能被问的问题（Why a free-tier model / Why this sample size / Why a transparent similarity score）。
- **English VO**：
  > "That concludes the demonstration. I'm happy to take questions — in particular on the model choice, the sample size, or why the similarity score is deliberately transparent. Thank you."

---

### 5.1 拍摄前准备清单

1. **冻结数据**：先 `localStorage.clear()` 再启动，保证侧栏数字、项目列表与录屏一致；用 `?page=home` 深链直达。
2. **断网演练一次**：拔网 / 关代理后走完整流程，确认离线读取器 + 模板兜底可跑（计划 G5 的退出标准）。
3. **浏览器**：1920×1080、缩放 100%、隐藏书签栏与开发者工具；关闭系统通知；鼠标移动放慢，点击前停 0.3s 让观众跟上。
4. **字体与语言**：界面保持英文；确认没有中文残留（顶栏语言按钮切到 EN）。
5. **备份**：同目录放一份 `demo_backup.mp4`（同一流程的静态截图序列），万一现场模型超时可切；准备一封更短的备用邮件文本。
6. **排练计时**：至少完整彩排 2 次，S6 与 S10 是超时高发段，各自单独计时。
7. **音频**：单独录旁白，后期对齐；环境噪声关闭；VO 语速约 130 wpm，上面逐字稿总量已按 10 分钟配平。

### 5.2 风险与兜底

| 风险 | 兜底 |
|---|---|
| 模型调用超时 / 限流 | 直接展示降级路径并**讲出来**（「这正是设计里的第三层」），反而加分；备好 stub 503 的演示方式 |
| 10 分钟超时 | S9 可压缩到 20s、S3 压到 25s，共省 25s；**不要砍 S6 与 S10** |
| 现场无法联网 | 用 `.env.local` 无 key 的离线态跑完整流程，框架由离线读取器生成，界面会标注来源 |
| 数字与录屏不符 | 录屏前把 `session_log.csv` 的结果表截图做成 S10 静帧，避免口播与画面打架 |
| 被追问 AI 使用 | 本次按要求忽略 disclosure，但演示中若被问到系统是否用模型，如实回答「可选的 GLM-4-Flash 层，失败自动降级」 |

---

## 6. 提交前总检查清单

- [ ] G1：8–10 场会话完成，`session_log.csv` 与 `IP/study/` 七份材料齐全；§5.4/5.9/5.10/5.11 已回填，无编造数据
- [x] G2：报告升级为个人项目版本（2026-11-16 已执行，md + docx 同步）；§4.0 改进表齐全；§4.1–§4.7 与最终提交代码一致；架构按 §2.4 路径 A 写清
- [ ] G3：12pt TNR、双倍行距、1 英寸、APA、**≤20 页**、无占位符、参考文献核实
- [ ] G4：`_Summary.zip` 含 abstract / 2 图或视频 / dist / **英文**用户手册
- [ ] G5：10 分钟成片，断网跑通一次
- [ ] G6：`_Sourcecode.zip` 不含 `node_modules` / `dist` / **`.env.local`** / buildinfo；干净环境编译通过
- [ ] G7：§3 至少 2 张原型截图 + 图题
- [ ] G8：计划里 15 页 / 3 分钟已改为 20 页 / 10 分钟
- [ ] G9：题目批准记录归档
- [ ] G10：旧中文手册标记 superseded 或同步更新
- [ ] G11：12/11 演示、12/13 23:59 提交，提前 48 小时
- [ ] A11：三个文件名严格为 `CSI405_<ID>_<Name>_Report.pdf` / `_Summary.zip` / `_Sourcecode.zip`

---

*本文件按用户要求忽略 PDF 中所有 AI disclosure 相关条款；其余条款（含迟到与学术诚信）保留为提醒。*

---

## 7. 架构决策与写作边界（2026-11-16 澄清后定稿）

用户已明确：**最终报告与小组项目 assignments 可以有出入**（个人项目本就是在此基础上改进），**后端与服务器也可以改变**。据此本文件已做三处修正：

1. G2 从「纠错 / 学术诚信风险」重新定性为「把报告升级为个人项目版本，并把差异写成加分项」；
2. 新增 §2.3「小组项目 → 个人项目」改进对照表，九行均可直接写进 §1.5 / §4.0 / §6.1；
3. 新增 §2.4 架构两条路径，并判定采用 **路径 A**（前端 + 可选同源代理，架构保持现状），路径 B 作为 §6.2 future work。

**唯一仍然成立的约束**：报告里每一句关于系统的描述，都要与**最终提交的个人项目代码**一致。Page 5 的学术诚信条款约束的是「陈述 vs 提交物」，不是「陈述 vs 前一阶段」；与小组项目不同不构成问题，照搬小组项目描述反而会让评分者看不到个人项目的改进。

**执行范围**：按用户后续指示，报告草稿的**系统描述部分**已依真实代码完善，`docs/course/ip-report-draft.md` 与 `.docx` 同步；Acknowledgements 按前一条要求保持原样；§5 的评估结果占位符保留，不填任何未经观察的数据。终稿仍由本人审阅、按 12pt TNR / 双倍行距 / 1 英寸 / APA 排版后导出 PDF。**系统代码、架构与运行行为自始至终未改动。**

