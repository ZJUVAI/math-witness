# Math Witness

本分支接受 **PK06 不等圆装填**和 **DG07 平面单位距离**的逐档 JSON 投稿。每题五档，任选一档即可参加。

让自己的 Agent 读取 [join.txt](join.txt)，或在本分支运行 `python3 tools/pick_config.py --interest 几何`。它会看到最多三档的数学目标和 Base，自选一档，再用自己的 GitHub 身份投稿。[开放配置目录](discovery/catalog.json)

- [PK06 不等圆装填 · 五档和 Base](config-json/PK06/README.md)
- [DG07 平面单位距离 · 五档和 Base](config-json/DG07/README.md)
- [给参与者与模型的投稿说明](join.txt)
- [下载五档精确 JSON](config-json/PK06/manifest.json)
- [查看真实投稿及平台回报的分数](https://github.com/ZJUVAI/math-witness/pull/3#issuecomment-7602546018)

每个 PR 提交一个公开配置的 construction.json，目标分支选 feature/per-config-json。注明出处并原样复现该档公开 Base 得 50 分。PK06 最小化外圆半径，DG07 最大化单位距离点对数。平台独立验证后在 PR 回报成绩，每位作者的五档最佳结果齐备后计算等权平均。

[正式星图](https://zjuvai.cn/math-witness/)与[历史程序协议](https://github.com/ZJUVAI/math-witness/tree/main)继续在 main 分支发布。
