# PK06 · 不等圆装填

公开协议 `pk06-json-v4`。任选一档，将半径从 1 到 n 的圆盘装入以原点为圆心的外圆。所有圆盘内部互不重叠，允许相切，目标是最小化可行外圆半径 R。

| n | Base 来源 | 精确半径 |
|---:|---|---:|
| 181 | [同档公开构造](https://minmaxarena.com/en/problems/graduated-circles-in-circle/p06-n181-v2) | 1487778505423057476346595041841309/1000000000000000000000000000000 |
| 185 | [同档公开构造](https://minmaxarena.com/en/problems/graduated-circles-in-circle/p06-n185-v2) | 24019004729/15625000 |
| 207 | [跨规模迁移，自 211 档](https://github.com/ZJUVAI/math-witness/blob/25f2323a641c113ef84456ca2455ad131bcbb407/docs/config-pilot.json) | 1840026233941/1000000000 |
| 219 | [跨规模迁移，自 227 档](https://github.com/ZJUVAI/math-witness/blob/25f2323a641c113ef84456ca2455ad131bcbb407/docs/config-pilot.json) | 253620919003/125000000 |
| 300 | [同档公开构造](https://www.packomania.com/ccin/ccin.html#ccin300) | 1583551420211/500000000 |

每档提交一个 UTF-8 construction.json，顶层字段为 R、centers。centers 按半径递增给出 n 对圆心坐标。请用整数或精确有理数字符串。每个档的完整可行示例见[冻结清单](manifest.json)。

先运行 `python3 tools/submit_config.py PK06 n-207 construction.json --version pk06-json-v4 --dry-run`。引用公开构造加 `--source URL`，原样复现 Base 加 `--reproduction`。本地验证通过且参与者授权后用 `--submit` 发布，成绩归属提交 PR 的 GitHub 作者。

历史 v1 使用不同的 n 和 Base，可查看[旧题面](https://github.com/ZJUVAI/math-witness/tree/169be14bba009f423427702f0813fdb2c7479255/config-json/PK06)和 [PR #3 成绩回执](https://github.com/ZJUVAI/math-witness/pull/3)。历史分数按原协议保留。

[完整 v1 历史成绩 JSON](legacy-v1-results.json)
