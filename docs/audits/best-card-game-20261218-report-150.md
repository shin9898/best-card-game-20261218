# best-card-game-20261218 構築レポート（チケット150）

- 日付: 2026-12-18
- ブランチ: maint/best-card-game-20261218-build-150
- slug: best-card-game-20261218-0000

## 結論

**未完了（段階5で停止）。** ゲーム本体・main.ts・vendor・LICENSE・README はコミット済み。
しかしこのセッションの sandbox ではヘッドレスブラウザが起動できず、screenshots/ を撮影できなかった。
screenshots/ が空なので `node main.ts` は buildDossier に拒否されて exit 1 になる。指示書に従い、別経路では回避していない。
sandbox の外で下の「残作業」を実行すれば、受け入れ基準2〜4を満たせる見込み。

- 構築コミット（ゲーム一式の最終）: `54b591e2aaf1ee5bb7694a6c67d2a53cfe78ec66`（このレポートの最終化コミットはその後）

## 段階記録

| 段階 | 状態 | 記録 |
|---|---|---|
| 0. レポート作成 | 完了 | 本ファイル |
| 1. 環境・資格情報 | 完了 | `~/claude-queue/.makefun/credentials` は存在のみ確認（中身は未読）。`gh auth status`: shin9898 でログイン済み。`node --version`: v22.18.0 |
| 2. requirements 確認 | 完了 | `GET https://make.fun/api/competitions/best-card-game-20261218-0000/requirements`: competition.status=`open`、entry_fee=`null`、deadlines.entries_close=`2026-12-19T00:00:00.000Z`（= 2026-12-19 09:00 JST） |
| 3. kit 再取得・照合 | 完了（一致） | `GET https://make.fun/c/best-card-game-20261218-0000/kit` → 200, tarball sha256 `f4adf390…81ea4de`。kit.json `bundle_sha256` = `cac5e340d460b0d4f5960a4922c331a9b57b28f6cf48d4badbad559d9dc461d8`。サイト側: requirements `escrow.hashes.rules_sha256` と `GET /api/competitions/<slug>` の `bundleSha256` がともに同値 → **一致** |
| 4a. ヘッドレスブラウザ事前確認 | **失敗（sandbox）** | 下記「ヘッドレスブラウザが起動できない件」参照 |
| 4. 実装 | 完了 | `e3c1dba`（ルール・AI）、`74b4a90`（画面・演出・成果物一式）、`54b591e`（撮影スクリプト修正）。`vendor/makefun-game.ts` は kit の `starter/vendor/makefun-game.ts` と `cmp` 一致、sha256 `dc671875…4376129` は kit.json の記載と一致 |
| 5a. `node main.ts` | **失敗（screenshots 未撮影のため）** | 下記引用 |
| 5b. スクリーンショット撮影 | **失敗（sandbox）** | `sh tools/screenshots.sh` が Chrome 起動時に上と同じ `Failed to create socket directory.` で終了。screenshots/ は空 |
| 6. bundle / kit check / submit | 実施せず（範囲外） | チケット151の担当 |

### ヘッドレスブラウザが起動できない件

この実装セッションの Bash sandbox（macOS Seatbelt）内では、ヘッドレスブラウザが起動直後に終了した。別経路（他ブラウザ等）での回避はしていない。

1. Google Chrome 159.0.8154.112 `--headless=new --screenshot`（`--user-data-dir` は `$TMPDIR` 配下）:
   ```
   [28639:16885063:1218/113903.963182:ERROR:chrome/browser/process_singleton_posix.cc:1046] Failed to create socket directory.
   [28639:16885063:1218/113903.963482:ERROR:chrome/app/chrome_main_delegate.cc:634] Failed to create a ProcessSingleton for your profile directory. This means that running multiple instances would start multiple browser processes rather than opening a new window in the existing process. Aborting now to avoid profile corruption.
   ```
2. Playwright 同梱 chromium_headless_shell-1223 `--screenshot`:
   ```
   [1218/113918.299028:FATAL:base/apple/mach_port_rendezvous_mac.cc:159] Check failed: kr == KERN_SUCCESS. bootstrap_check_in org.chromium.Chromium.MachPortRendezvousServer.28699: Permission denied (1100)
   ```

### `node main.ts` の結果（Node v22.18.0、`MAKEFUN_OUTPUT_DIR=out`）

```
main.ts: no dossier.json written: buildDossier refuses this entry (1 reason):
  dossier: screenshots/ holds no image (the first by name is the cover)
(buildDossier stopped at the first it met: buildDossier: screenshots/ holds no image: the first is the cover)
exit=1
```

screenshots/ が空であることだけが拒否理由。game/ 側の上限（ファイル数・サイズ・index.html）には引っかかっていない。

## 残作業（sandbox の外で実行するコマンド）

リポジトリのルート（この worktree）で:

```sh
sh tools/screenshots.sh                                   # screenshots/1-title.jpg 2-duel.jpg 3-victory.jpg 4-defeat.jpg
rm -rf out && mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts && echo OK
git add screenshots && git commit -m "feat: スクリーンショット4枚を追加"
```

撮影後に確かめること: 4枚がそれぞれタイトル・対戦・勝利・敗北で、各 256 KiB 以下（1280×800 の JPEG 品質86。超える場合は `formatOptions` を下げる）。

## ゲーム概要（自作）

**Lanternfall: a duel of four lights。** ルール、名前（Lanternfall、Mirelle、Wheel of Lights、Flare/Wax/Snare/Swell 等）、
カードの絵（canvas のパスで描画）、効果音（Web Audio で合成）はすべてこのセッションで新規に書いたもの。
既存の商業ゲームの名前・キャラクター・絵・音は使っていない。画像・音声・フォントのファイルは無い。

- 2人のランタン守りがそれぞれ Flame 30、デッキ 32枚（Sun / Moon / Thorn / Tide の4スート × 1〜8）を持つ
- 手番の leader が volley を表向きに出す: 1枚、Chord（同スート2枚）、Twin（同値2枚、+2）。相手も volley で応じる
- スートの輪 Sun › Thorn › Tide › Moon › Sun。相手に勝つスートを含めば Edge +3
- power が高い側が差分を相手の Flame から削り、含むスートの効果が発動: Sun +2 ダメージ、Moon 回復2、Thorn 相手の手札1枚を捨てさせる、Tide 1枚引く。2スートの Twin は両方発動
- 引き分けは双方 -1（1未満にはならない）。毎ターン1枚ドロー（手札0なら3枚）。相手の Flame を 0 にしたら勝ち。40ターンで Flame の多い側が勝つ
- 相手 AI（Mirelle）: 応答時は全合法手をスコアで比較。先手時は、こちらの未公開カードから手札を10回サンプリングし、各手の期待値で選ぶ。12% の確率で次善手を選ぶ
- 画面: タイトル（ルール説明・ライバル紹介）、対戦（相手の裏向き手札、自分の手札、両者の Flame メーター、山札と捨て札、クラッシュ領域と power 内訳、勝敗予測、ログ、スートの輪、相手の読み筋）、勝利、敗北（戦績つき）
- 操作: マウス（カードをクリック → Play）、キーボード（1〜8 / 矢印と ↑ で選択、Enter で出す、Esc で解除、M でミュート）
- 演出: 山札からの配り、カードの移動と裏返し、ダメージ・回復の数値表示、画面の揺れ、パーティクル、勝利画面の光線と紙吹雪
- 撮影用: `game/index.html?shot=title|play|win|loss&seed=N`。ゲーム自身のルールと AI で実際に対局を進めて該当場面を作る。通常プレイでも全画面に到達できる

## ブラウザを使わずに確かめたこと（ヘッドレスブラウザの代わりにはならない）

- **ルールの終了性と勝率**: Node で AI 同士を 300 局対戦。全局が決着し、平均 10.7 ターン、最長 23 ターン、40ターン打ち切り 0 件
- **画面コードの実行**: Node の `vm` で 4 本のスクリプトを、全呼び出しを受けるダミー canvas の上で実行した。`?shot=title/play/win/loss` の各場面と、キー入力だけの通しプレイ（タイトル → 対戦 → 終局画面）で例外なし。描画テキストに LANTERNFALL / Power / Answer Mirelle / VICTORY / DEFEAT / Duel again が出ることを確認
- **ES module として解析できるか**（js_parses）: 4 ファイルとも `.mjs` にコピーして `node --check` を通した
- **ネットワーク参照**: `grep -rnE "https?://" game/` は 0 件。index.html が読むのは `./src/*.js` の4本だけで、画像・音声・フォントは読み込まない
- 実ブラウザでの表示・オフライン動作のログは**未取得**（受け入れ基準4は未達）

## 受け入れ基準の状況

| # | 状況 |
|---|---|
| 1 kit 再取得・sha256 照合 | 達成（一致） |
| 2 Deliverables 構成 | screenshots/ 以外は達成。screenshots/ が空のため `node main.ts` は exit 1 |
| 3 完成品として遊べる | 実装済み。スクリーンショットでの確認は未実施 |
| 4 ネットワーク要求なしの動作記録 | 静的確認のみ。ヘッドレスブラウザのログは未取得 |
| 5 レポートのコミット | 達成（本ファイル） |

## 気づいた点・矛盾

- 指示書は「Chrome の --headless --screenshot」での撮影を求めているが、実装セッションの sandbox は Chrome の起動（ソケットディレクトリ作成、mach port の登録）を許可していない。撮影はこの sandbox 外で行う必要がある
- requirements の `how_to_submit.readme_template` にある `{referral_code}` は値が分からないため、README ではその URL から `ref=` パラメータを外した（テンプレートの文字列は残していない）。GitHub About（website と topic makefun）の設定はチケット151で行う
- 資格情報: `~/claude-queue/.makefun/credentials` は存在だけ確認し、中身は開いていない。`gh auth status` の出力に出たトークン表示は伏せ字のもので、このレポートには転記していない
