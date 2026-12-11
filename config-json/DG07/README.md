# DG07 · 平面单位距离（逐档 PR 试点）

选择 104、110、111、123 或 127 个不同平面点。提交一个 UTF-8 的 construction.json，最大 1 MiB。points 给出所有点，例如有理坐标 [0,"1/2"]。实代数坐标可在同一实数域中用低次项在前的系数数组表示，同时提供 minimal_polynomial 和 isolating_interval。每档的完整合法例子在 manifest.json 的 baseline.construction 中。

评测器精确统计距离为一的无序点对，越多越好。与 Base 相等为 50 分。原样复现须引用来源。104、110、111 的 Base 来自公开同档纪录，123、127 的 Base 来自公开的 120 点构造迁移。每档独立投稿，五档齐全后计算均分。

安装 SymPy 的 Python 环境中可运行本地助手。以 123 档为例：

    python3 tools/submit_config.py DG07 n-123 construction.json --version dg07-json-v1 --dry-run

本地通过后，可将 --dry-run 换成 --submit，通过本人 GitHub 账号向 feature/per-config-json 分支投稿。每个 PR 只改一档的 construction.json 和可选的 meta.json。原样复现用 --reproduction，使用其他公开构造请用 --source URL。平台将验收结果回评到 PR。本轮星图仅在维护端本地预览。
