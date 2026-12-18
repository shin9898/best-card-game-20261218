# best-card-game-20261218 構築・再試行レポート（チケット168）

- 日付: 2026-12-18
- ブランチ: maint/best-card-game-20261218-rebuild-168
- slug: best-card-game-20261218-0000
- 取り込み元: origin/maint/best-card-game-20261218-build-150（先端 `a145404b27f5764c1c95040ae0b08a5319fe1bfb`）

## 結論

**未完了（段階5で停止）。** build-150 の成果物はこのブランチへマージ済み（受け入れ基準1・5は達成）。
しかしこのセッションの sandbox でもヘッドレスブラウザ（Google Chrome）が起動できず、screenshots/ を撮影できなかった。
screenshots/ が空のため `node main.ts` は buildDossier に拒否されて exit 1 になる。チケット150と同じ原因・同じエラーで、
指示書（「検証が失敗したらその段階で止める。別経路で回避しない」）に従い、ここで止めた。
後続の提出チケット（169相当）の前に、sandbox の外で下の「残作業」を実行する必要がある。

- 構築コミット（ゲーム一式。build-150 から取り込んだ最終）: `54b591e2aaf1ee5bb7694a6c67d2a53cfe78ec66`
- 取り込み（マージ）コミット: `31799a0`（このブランチ上。レポート最終化コミットはその後）

## 段階記録

| 段階 | 状態 | 記録 |
|---|---|---|
| 1. レポート作成 | 完了 | `804af6f` で雛形をコミット |
| 2. 環境・資格情報 | 完了 | `~/claude-queue/.makefun/credentials` は `test -e` で存在のみ確認（中身は未読）。`/usr/local/bin/gh auth status`: `Logged in to github.com account shin9898 (keyring)`、Active account: true。`node --version`: v22.18.0 |
| 3a. requirements 確認 | 完了 | `GET https://make.fun/api/competitions/best-card-game-20261218-0000/requirements` → 200。competition.status=`open`、entry_fee=`null`、deadlines.entries_close=`2026-12-19T00:00:00.000Z`（= 2026-12-19 09:00 JST）。`GET /api/competitions/<slug>` も 200、status=`open`、entryFeeUsd=`null` |
| 3b. kit 再取得・照合 | 完了（一致） | `GET https://make.fun/c/best-card-game-20261218-0000/kit` → 200 application/gzip。kit.json `bundle_sha256` = `cac5e340d460b0d4f5960a4922c331a9b57b28f6cf48d4badbad559d9dc461d8`。requirements の `escrow.hashes.rules_sha256` と `/api/competitions/<slug>` の `bundleSha256` がともに同値 → **一致**。kit.json の phase=`dev`、dossier_screenshots max 4 / 各 262144 bytes、limits min 3 / 長辺 1280 以下 / 短辺 480 以上 |
| 4. build-150 の取り込み | 完了 | `git merge --no-ff origin/maint/best-card-game-20261218-build-150` → `31799a0`。競合なし。下記「取り込んだファイル」参照。既存ブランチ自体は変更していない |
| 4b. vendor の無改変確認 | 完了 | `vendor/makefun-game.ts` は今回再取得した kit の `starter/vendor/makefun-game.ts` と `cmp` で一致。sha256 `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129` |
| 5a. スクリーンショット撮影 | **失敗（sandbox）** | 下記引用。screenshots/ は空のまま |
| 5b. `node main.ts` | **失敗（screenshots 未撮影のため）** | 下記引用 |
| 6. bundle / kit check / submit | 実施せず（範囲外） | 後続の提出チケットの担当 |

### 取り込んだファイル（`git diff --stat e733ded origin/maint/best-card-game-20261218-build-150`）

```
 .gitignore                                        |    2 +
 LICENSE                                           |   23 +
 README.md                                         |   43 +-
 docs/audits/best-card-game-20261218-report-150.md |  106 ++
 game/index.html                                   |   22 +
 game/src/audio.js                                 |   90 ++
 game/src/main.js                                  | 1069 ++++++++++++++++++
 game/src/render.js                                |  453 ++++++++
 game/src/rules.js                                 |  383 +++++++
 main.ts                                           |  172 +++
 serve.ts                                          |   72 ++
 tools/screenshots.sh                              |   20 +
 vendor/makefun-game.ts                            | 1203 +++++++++++++++++++++
 13 files changed, 3657 insertions(+), 1 deletion(-)
```

Deliverables との対応: main.ts ✓ / vendor/makefun-game.ts（無改変）✓ / game/（index.html と src/*.js 4本）✓ / LICENSE ✓ / README.md ✓ / **screenshots/ ✗（0枚）**

### 5a. ヘッドレスブラウザが起動できない件（エラー原文）

`sh tools/screenshots.sh`（Google Chrome `--headless=new --screenshot`、`--user-data-dir` は `$TMPDIR` 配下）:

```
[1218/214746.108626:ERROR:third_party/crashpad/crashpad/util/mac/xattr.cc:41] getxattr size org.chromium.crashpad.database.initialized on file /Users/apple/Library/Application Support/Google/Chrome/Crashpad: Operation not permitted (1)
...
[65599:17355108:1218/214746.256728:ERROR:chrome/browser/process_singleton_posix.cc:1046] Failed to create socket directory.
[65599:17355108:1218/214746.257158:ERROR:chrome/app/chrome_main_delegate.cc:634] Failed to create a ProcessSingleton for your profile directory. This means that running multiple instances would start multiple browser processes rather than opening a new window in the existing process. Aborting now to avoid profile corruption.
```

指示書が挙げるもう一つの手段の Playwright MCP は、このセッションでは利用できなかった（ツール検索で該当なし）。
チケット150では Playwright 同梱の chromium_headless_shell も `bootstrap_check_in ... Permission denied (1100)` で失敗している。
起動フラグの調整や別ブラウザでの回避は、指示書に従い試していない。

### 5b. `node main.ts` の結果（Node v22.18.0、`MAKEFUN_OUTPUT_DIR=out`）

```
main.ts: no dossier.json written: buildDossier refuses this entry (1 reason):
  dossier: screenshots/ holds no image (the first by name is the cover)
(buildDossier stopped at the first it met: buildDossier: screenshots/ holds no image: the first is the cover)
exit=1
```

拒否理由は screenshots/ が空であることの1件だけ。

## 残作業（sandbox の外で実行するコマンド）

この worktree（`~/claude-queue/worktrees/168`）のルートで:

```sh
sh tools/screenshots.sh        # screenshots/1-title.jpg 2-duel.jpg 3-victory.jpg 4-defeat.jpg を作る
rm -rf out && mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts && echo OK
git add screenshots && git commit -m "feat: スクリーンショット4枚を追加 (168)"
```

撮影後に確かめること: 4枚がそれぞれタイトル・対戦・勝利・敗北で、各 262144 bytes 以下、長辺 1280 以下（1280×800 で撮影）。
`file://` で開いて描画できたこと自体が、静的ファイルだけで動く記録になる（受け入れ基準4）。

予定しているスクリーンショットと画面の対応:

| ファイル | URL | 画面 |
|---|---|---|
| 1-title.jpg（カバー） | `game/index.html?shot=title&seed=1` | タイトル |
| 2-duel.jpg | `?shot=play&seed=1` | 対戦（相手の裏向き手札・自分の手札・Flame メーター） |
| 3-victory.jpg | `?shot=win&seed=1` | 勝利 |
| 4-defeat.jpg | `?shot=loss&seed=1` | 敗北 |

## ゲーム概要（自作）

**Lanternfall: a duel of four lights。** ルール、名前（Lanternfall、Mirelle、Wheel of Lights、Flare/Wax/Snare/Swell 等）、
カードの絵（canvas のパスで描画）、効果音（Web Audio で合成）はすべて自作（チケット150の実装セッションで新規に書いたもの）。
既存の商業ゲームの名前・キャラクター・絵・音は使っていない。画像・音声・フォントのファイルは無い。

- 2人のランタン守りがそれぞれ Flame 30、デッキ 32枚（Sun / Moon / Thorn / Tide の4スート × 1〜8）を持つ
- 手番の leader が volley を表向きに出す: 1枚、Chord（同スート2枚）、Twin（同値2枚、+2）。相手も volley で応じる
- スートの輪 Sun › Thorn › Tide › Moon › Sun。相手に勝つスートを含めば Edge +3
- power が高い側が差分を相手の Flame から削り、スート効果が発動（Sun +2 ダメージ、Moon 回復2、Thorn 相手の手札1枚を捨てさせる、Tide 1枚引く）
- 相手の Flame を 0 にしたら勝ち。40ターンで Flame の多い側が勝つ
- 画面: タイトル、対戦（相手の裏向き手札、自分の手札、両者の Flame メーター＝ライフ表示、カードは値とスートを表示）、勝利、敗北

## ネットワーク要求なしで動くことの確認（静的確認のみ）

- `grep -rnE "https?://" game/` は 0 件（今回マージ後に再実行）
- index.html が読むのは `./src/*.js` の4本だけ（チケット150のレポートより）
- 実ブラウザでのオフライン動作ログは**未取得**（受け入れ基準4は未達）

## 受け入れ基準の状況

| # | 状況 |
|---|---|
| 1 build-150 の取り込み | 達成（`--no-ff` マージ `31799a0`、取り込み元先端 `a145404`） |
| 2 Deliverables 構成 | screenshots/ 以外は達成。screenshots/ が空のため `node main.ts` は exit 1 |
| 3 4画面の確認 | 実装済み（`?shot=title|play|win|loss`）。スクリーンショットでの確認は未実施 |
| 4 ネットワーク要求なしの動作記録 | 静的確認のみ。ヘッドレスブラウザのログは未取得 |
| 5 レポートのコミット | 達成（本ファイル） |

## 気づいた点・矛盾

- 指示書は sandbox 内の実装セッションでヘッドレスブラウザ撮影を求めているが、チケット150・168 とも同じ sandbox 制約（Chrome のソケットディレクトリ作成と Crashpad の xattr、Chromium の mach port 登録が拒否される）で起動できない。再投入しても同じ結果になるため、撮影は sandbox 外で行うか、sandbox 設定の判断（本人）が必要
- kit の tarball 自体の sha256 は `d4d1303e…57525` で、チケット150記録の `f4adf390…81ea4de` と異なる。照合対象の `bundle_sha256` は一致しているため、tarball の再生成（アーカイブのメタデータ差）と判断し、停止条件には当てはめていない
- kit の starter/shots.json は `start/play/end` の3枚だが、本作は `title/play/win/loss` の4枚（上限4枚以内）
- 資格情報: credentials は存在確認のみ。`gh auth status` のトークン表示は転記していない
