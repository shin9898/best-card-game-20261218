# best-card-game-20261218 構築レポート（チケット150）

- 日付: 2026-12-18
- ブランチ: maint/best-card-game-20261218-build-150
- slug: best-card-game-20261218-0000

## 段階記録

| 段階 | 状態 | 記録 |
|---|---|---|
| 0. レポート作成 | 完了 | 本ファイル |
| 1. 環境・資格情報 | 完了 | `~/claude-queue/.makefun/credentials` は存在のみ確認（中身は未読）。`gh auth status`: shin9898 でログイン済み。`node --version`: v22.18.0 |
| 2. requirements 確認 | 完了 | `GET https://make.fun/api/competitions/best-card-game-20261218-0000/requirements`: competition.status=`open`、entry_fee=`null`、deadlines.entries_close=`2026-12-19T00:00:00.000Z`（= 2026-12-19 09:00 JST） |
| 3. kit 再取得・照合 | 完了（一致） | `GET https://make.fun/c/best-card-game-20261218-0000/kit` → 200, tarball sha256 `f4adf390…81ea4de`。kit.json `bundle_sha256` = `cac5e340d460b0d4f5960a4922c331a9b57b28f6cf48d4badbad559d9dc461d8`。サイト側: requirements `escrow.hashes.rules_sha256` と `GET /api/competitions/<slug>` の `bundleSha256` がともに同値 → **一致** |
| 4a. ヘッドレスブラウザ事前確認 | **失敗（sandbox）** | 下記「ヘッドレスブラウザが起動できない件」参照 |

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
