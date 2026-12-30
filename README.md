<p align="center">
  <a href="https://zjuvai.cn/math-witness/"><img src="assets/math-witness.svg" width="100%" alt="Math Witness — Heilbronn triangles, unit distances, and disk packing"></a>
</p>

<p align="center">
  <strong>A benchmark for constructive mathematics</strong><br>
  400 challenges &nbsp;·&nbsp; 302 problem families &nbsp;·&nbsp; Independently verified programs
</p>

<p align="center">
  <a href="https://zjuvai.cn/math-witness/#problems"><strong>Explore the atlas</strong></a> &nbsp;·&nbsp;
  <a href="#try-a-verifier">Quick start</a> &nbsp;·&nbsp;
  <a href="#submit-your-own-program">Submit a program</a> &nbsp;·&nbsp;
  <a href="https://zjuvai.cn/math-witness/#scoring">Scoring</a>
</p>

**How large can you make the smallest triangle formed by 47 points in a unit square?** Write a program that places the points. An independent verifier checks the constraints and measures the smallest triangle. You can submit a better construction without proving it is optimal.

Explore the reference constructions for [47 points in a square](https://zjuvai.cn/math-witness/#task=DG01-47), [93 unit distances](https://zjuvai.cn/math-witness/#task=DG20-30), and [55 equal disks](https://zjuvai.cn/math-witness/#task=PK22-55).

## Leaderboards

[Snapshot · 2026-12-23](https://github.com/ZJUVAI/math-witness/tree/da1c4fb5cd0ee4884c61a17f238a88be6c372ced) &nbsp; · &nbsp; [Live community standings ↗](https://zjuvai.cn/math-witness/#community) &nbsp; · &nbsp; [Model results by family ↗](https://zjuvai.cn/math-witness/#board)

### Community

| Rank | Constructor | Families | Above Reference | Matched | Points |
| ---: | :--- | ---: | ---: | ---: | ---: |
| 1 | [ZhengtongDu](https://zjuvai.cn/math-witness/#profiles=zhengtongdu) | 115 | 16 | 99 | **7161.25** |
| 2 | [MinfengZhu](https://zjuvai.cn/math-witness/#profiles=minfengzhu) | 115 | 13 | 97 | **7104.65** |
| 3 | [BruceW-07](https://zjuvai.cn/math-witness/#profiles=brucew-07) | 8 | 3 | 4 | **550.42** |
| 4 | [JLU-CMX](https://zjuvai.cn/math-witness/#profiles=jlu-cmx) | 3 | 0 | 1 | **94.80** |

### Models

| Rank | Model | Budget per challenge | Coverage | Above Reference | Matched | Score |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: |
| — | Sol 6.2 high | 10 min | 398 / 400 | 26 | 192 | **—** |

The previous [200-challenge snapshot](docs/history/pre-400.json) scored Sol 6.2 high at 53.62. Six challenges without verified results received one fresh 10-minute attempt each. Only verified programs count toward coverage.

Community points add up across families. Model scores average all 400 challenges equally. [How rankings work ↓](#how-rankings-work)

## Try a verifier

[Download the DG01-47 kit](https://zjuvai.cn/math-witness/kits/DG01-47.zip), unzip it, and run this command from the folder containing `v2/` and `program/`.

```sh
python3 v2/verify.py DG01 47 v2/examples/DG01-47.valid.json
```

The sample's smallest triangle has area `1/4477456`. The sample demonstrates the file format. Open `v2/guides/DG01-47.txt` for the exact coordinate rules, then try to improve the minimum area.

## Submit your own program

1. **Choose a challenge.** Open a card in the [problem atlas](https://zjuvai.cn/math-witness/#problems) and select a size. Use **Copy to Agent** to get the task, kit link, resource limits, and packaging instructions.
2. **Build your submission.** Create `submission/src/` in the kit root. Copy `program/template.json` to `submission/program.json` and fill in the fields described in `program/README.md`. Write a deterministic Python 3.12 solver in `submission/src/solve.py` using only the standard library. It must write `construction.json` in its working directory.
3. **Run, verify, and pack.** For DG01-47, run the commands below from the kit root. For another challenge, replace `DG01` and `47` with its family ID and size.

   ```sh
   (cd submission && python3 src/solve.py)
   python3 v2/verify.py DG01 47 submission/construction.json
   python3 program/pack.py DG01 47 submission
   ```

4. **Open one pull request per program.** [Fork the repository](https://github.com/ZJUVAI/math-witness/fork), create a clean branch from the latest upstream `main`, and copy the ZIP named in the packer's receipt to the path below. Rename the archive to `submission.zip` without repacking it. Use your lowercase GitHub login and the full instance ID.

   ```text
   programs/<login>/<instance>/submission.zip
   ```

   For example, `programs/alice/DG01-47/submission.zip` should be the only changed file in Alice's PR. Open a non-draft PR against `ZJUVAI/math-witness:main` and keep the branch available.

### What happens after you submit?

The judge runs your solver offline. It must reproduce `construction.json` byte for byte. The judge independently verifies the construction and posts a receipt linking to your result and profile.

- **Verified** — Keep the PR open. Once the receipt is posted and your result appears on the site and your profile, the judge closes the PR without merging it.
- **Check failed** — Read the feedback, regenerate the ZIP, and push the fix to the same PR.

| Replay limits | Allowance |
| --- | --- |
| Compute | 1 core, 300 CPU seconds, 315 seconds elapsed |
| Address space | 1 GiB |
| Files | 512 KiB source, 1 MiB JSON, 2 MiB ZIP |
| Network and subprocesses | Disabled |

> **Public submissions** — Your source, construction, GitHub login, and score are public. Keep credentials and private data out of the archive.

## How rankings work

| View | What counts |
| --- | --- |
| Challenge | **Record** is the exact value of the construction. The arrow shows whether higher or lower is better. Equal values share a rank. |
| Community | Your highest **Score** across all sizes of each family earns points. Your total is the sum of those family points. |
| Model | Each of the 400 challenges counts once, including different sizes in the same family. All 400 results are required. |

**Model score** = sum of all 400 unrounded challenge scores ÷ 400. We round the final average to two decimal places for display. Community bonuses do not apply.

The **Score** scale has three milestones. The Search Base earns 0, the frozen Reference earns 60, and the selected theoretical bound earns 100.

For the community leaderboard, a family's best score `S` earns `S + max(0, S - 60)` points. For example, scores of 45 and 70 on two sizes of the same family earn **80 points total**. The 70 counts once and earns a 10-point bonus for beating the Reference. All verified submissions remain on your profile.

See the [scoring policy](https://zjuvai.cn/math-witness/#scoring) for the formulas, bounds, and the distinction between beating the Reference and establishing a research record.
