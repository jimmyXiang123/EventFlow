# 回顾式数据采集流程（Retrospective survey procedure）

适用：参与者已实际使用过 EventFlow、但当场未记录数据的补救采集。目标产出报告 §5.4 / §5.10 可引用的真实数据。

## 原则（三条，不可妥协）
1. **只收集参与者当前真实记忆与真实看法**，不回填、不推测、不代填任何数字。
2. **如实标注采集时点**：感知类（SUS、满意度、建议）与事实类回忆（有没有改过框架、卡在哪一步）允许回顾采集；表现类（用时、走错次数、完成判定）当场没记录就**留空并在报告里声明缺失**，不用估计值顶替。
3. **匿名化**：数据表只出现 P1–P6 编号；知情同意用下面第 2 步的一句话在问卷开头取得。

## 操作步骤（每位参与者约 10 分钟）

### 1. 触达
原参与者逐一联系，说明：上次使用后的记录没能保留，想请 TA 花 10 分钟重新填一次体验问卷，结果仅用于课程评估、匿名处理。**同意后再发**，不同意就跳过（样本量如实减少）。

### 2. 问卷头（固定文案，取得同意）
> 这份问卷回忆的是你在〔填写大约日期〕使用 EventFlow 的体验。问卷匿名，仅用于课程评估；其中表现类问题（用时、步骤）我们当时没有记录，因此不再询问。继续填写即表示你同意这些回答被匿名用于分析。

### 3. 问卷内容
直接用 `docs/planning/dual-survey.md` 用户版，按回顾场景取舍：
- **保留**：A 使用背景（1–3）、C 功能体感（8–13）、D SUS 标准 10 题（14–23）、E 建议（24–26）；
- **改造**：B 上手与完成（4–7）改为回忆口径（"回想当时，你最终把任务安排好了吗？卡在哪一步？"）——这是真实的记忆数据，合法；
- **删除**：需要当场观察的项（实际点击路径、错误操作尝试）不问了，报告里对应测量声明缺失。

### 4. 录入
每收到一份，逐行录入 `docs/planning/study-data-sheet.csv`（SUS_score 按表尾公式算，或我代算后你核对）。收到几份填几份，缺的列留空。

### 5. 报告写法（§5.4 / §5.10 的诚实措辞模板）
> Six participants from the target population used the system in their own time. The original session notes were not retained; the study data reported here were collected retrospectively (date) using the questionnaire in Appendix X. Perceptual measures (task-experience ratings, the System Usability Scale, free comments) are therefore memory-based, and performance measures (time on task, error counts) are not reported. This affects interpretation in two ways: recall decay may soften negative first-impression findings, and no observed-behaviour claims are made below.

## 数据进报告后各自流向
| 采集结果 | 报告位置 |
|---------|---------|
| 功能体感 8–13 | §5.10 表格（按功能均值/分布） |
| SUS 6 份 | §5.10（每人分数 + 中位数），对照 evaluation-plan 的通过线（≥68） |
| 开放题 24–26 原话 | §5.10/5.11 主题编码，每条主题挂 ≥1 条匿名引文 |
| 回忆版 B 区 | §5.10 完成情况的"自报"列，注明 self-reported |
| 未采集的表现类 | §5.9 一句话声明缺失，不留空白让人误以为做了 |

## 时间线（今天 12/3 起）
- 12/3 晚：发出问卷（腾讯文档/问卷星均可，用户版 26 题删改后约 20 题）；
- 12/4–12/5：回收 + 录入 CSV，我来跑描述统计（中位数、分布、SUS 折算）并生成图表；
- 12/6 前：数据进 §5.4/5.10，§5.11 讨论你执笔（写作红线），我给结构和小标题。
