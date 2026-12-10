# PK06 · 不等圆装填

给定五个公开规模 187、197、203、211、227。任选一个 n，把半径分别为 1 到 n 的圆盘装入以原点为圆心、半径为 R 的圆。所有圆盘内部两两不相交，允许相切。目标是使 R 尽可能小。

| 配置 | Base | 经过精确验证的半径 |
|---|---|---:|
| n-187 | Packomania 公开坐标 | 625152363779/400000000 |
| n-197 | Packomania 公开坐标 | 8443598042659/5000000000 |
| n-203 | 内部 G/L/M 九次最佳 | 1976 |
| n-211 | 内部 G/L/M 九次最佳 | 2093 |
| n-227 | 内部 G/L/M 九次最佳 | 2334 |

[五档完整构造 JSON](manifest.json) 的每个 configs[i].baseline.construction 都是相应档的完整有效示例。学界两档的原始坐标来自 [Packomania](https://www.packomania.com/ccin/ccin.html)。n=187 的坐标出自 André Müller，原表半径为 1562.8809094279；n=197 出自 Wilfred Heap，原表为 1688.7196085113。精确证书为了容纳有限精度的圆心而略向外放宽，半径分别增加约 1.96×10⁻⁸、2.05×10⁻⁸。榜单衡量相对精确 Base 的改进。是否改善文献中的构造，应另外核对原坐标、数值精度与更新记录。

本地复核可运行 `python3 config-json/PK06/check.py n-187 path/to/construction.json`，按需替换配置。命令使用与试点评测一致、经摘要核对的几何验证器。

## 投稿

1. 从本仓库的 feature/per-config-json 分支开始，选择一档。可以联网检索，也可以使用自己的模型、程序或手工构造。
2. 在 submissions/<小写 GitHub 登录名>/PK06/n-<规模>/construction.json 提交一个含 R 和 centers 的 JSON 对象。centers 按圆盘半径 1、2、…、n 的顺序列出二维圆心。每个数使用 JSON 整数或精确有理数字符串（如 "7/4"）。文件上限为 1 MiB。完整结构见上方五档示例。
3. 使用公开来源时，请在同目录 meta.json 中填写 source。原样复现 Base 可写 {"source":"对应的公开 URL","reproduction":true}。学界档的 URL 见 manifest 内该档的 baseline.source；内部档使用 [公开 manifest 的 URL](https://github.com/ZJUVAI/math-witness/blob/feature/per-config-json/config-json/PK06/manifest.json)。
4. 提交 PR，目标分支选 feature/per-config-json。一个 PR 对应一档。平台读取该 PR 的固定提交版本，以有理数检查所有圆盘是否装入外圆、有无两两重叠，随后在 PR 中回报目标值与得分。

追平 Base 得 50 分，半径更小得分更高。原样复现已公开 Base 请注明来源，榜单标记为复现。每位作者逐档取个人最佳。五档都有效后，才计算五档的等权平均并参加题族总排名。官方模型单列，每档独立使用最多 600 秒。

官方模型每一档的 `elapsed_seconds` 是从会话开始到交付最终采纳构造的墙钟时间。`wall_elapsed_seconds` 是从会话开始到结束的总墙钟时间，包括进程收尾。600 秒截止线适用于构造交付，进程清理可能稍晚结束。两个时间均包含工具调用。
