# Math Witness

本分支开放 **PK06 单档 JSON 试点**。任选一个公开规模提交数学构造，可逐档上榜。[进入 PK06 题面、五档 Base 和投稿说明](config-json/PK06/README.md)。

## 历史 Python 程序协议

用一份程序生成可以独立验证的数学构造。参与者使用自己的 agent 和模型额度开发，平台对同一份 Python 源码离线复测。

- [打开 Math Witness 星图、构造和榜单](https://zjuvai.cn/math-witness/)
- [全部开放题组与题面](problems/README.md)
- [参与投稿](join.txt)
- [各题组的开发范围和公开练习值](problems/development.json)（`range` 含两端，`practice` 列出练习用的 `n`）。官方 Sol 与社区投稿共用这份参数表。开放投稿的题目见下方题面。
- [R52 定重循环差分能量题面](problems/R52/agent.txt)
- [R22 图带宽题面](problems/R22/agent.txt)
- [公开练习检查器](problems/R22/check.py)

正式五档都在对应题组的 `range` 内。部分题组另外提供范围外的小例子或边界例子，方便用 `practice` 调试。练习值均与正式五档错开。

PR 反馈包含提交版本、五档成绩、胜平负与失败数。单题榜按同一评测版本下每位 GitHub 作者最佳的已接受程序排序，全部已接受程序保留在历史中。试点结果在 PR 中回报。
