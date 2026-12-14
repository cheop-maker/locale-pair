![LocalePair · 比對 JSON 翻譯檔，找出缺漏的鍵與變數](assets/cover.zh-Hant.svg)

**[線上試用](https://cheop-maker.github.io/locale-pair/?lang=zh-Hant)** · [English](README.md) · [測試結果](https://github.com/cheop-maker/locale-pair/actions/workflows/checks.yml) · [參與貢獻](CONTRIBUTING.md) · [MIT 授權](LICENSE)

譯者把 `{count}` 改成 `{total}` 時，兩份 JSON 都可能通過語法檢查，使用者卻看不到正確的訊息數量。**LocalePair** 會指出變數差異與兩份檔案的行號，方便你在合併前修正。

你可以在瀏覽器並排檢查兩份翻譯檔，也可以在 CI 執行相同的比對。兩種方式都能離線使用，無須安裝套件、註冊帳號或提供 API 金鑰。

## 一分鐘試用

1. [打開線上範例](https://cheop-maker.github.io/locale-pair/?lang=zh-Hant)。離線使用時，請[下載 ZIP](https://github.com/cheop-maker/locale-pair/archive/refs/heads/main.zip)，解壓縮後開啟 `docs/index.html`。
2. 內建英語與繁中範例會顯示 **4 個問題**。展開 `home.inbox`，按「定位譯文」，編輯器會選取第 4 行的內容。
3. 在「載入範例」選「修正後的範例」，結果會變成 **0 個問題**。選「比對本站中英文介面」，可以直接檢查本專案使用的[英文](locales/en.json)與[繁體中文](locales/zh-Hant.json)文字。

[![LocalePair 並排顯示原文、譯文，以及變數不符、空白譯文、缺少鍵和多餘鍵四種問題](assets/preview.zh-Hant.png)](https://cheop-maker.github.io/locale-pair/?lang=zh-Hant)

使用自己的檔案時，請把 JSON 分別拖進原文與譯文編輯器，或直接貼上內容，再按 **Ctrl / ⌘ + Enter**。檔案在本機記憶體內處理，重新整理就會清除編輯內容。匯出的 JSON 或 Markdown 報告省略完整譯文，仍含路徑、位置、類型及相關變數名稱。分享前請先確認這些資訊可以公開。

## 命令列

請在專案根目錄使用 Node.js 20 以上版本執行。第一組範例刻意保留問題，預期結束代碼為 1。

```sh
node bin/locale-pair.js examples/en.json examples/zh-Hant.json
```

```text
LocalePair · 4 issues
placeholder  "/home/inbox" (source L4, target L4) · {count} → {total}
empty  "/home/settings" (source L5, target L5)
missing  "/home/signOut" (source L6)
extra  "/home/profile" (target L6)
```

接著檢查修正後的範例、專案自己的兩份介面檔，並執行測試。

```sh
node bin/locale-pair.js examples/en.json examples/zh-Hant.fixed.json
node bin/locale-pair.js --format json locales/en.json locales/zh-Hant.json
node --test
```

| 結束代碼 | 意義 |
| --- | --- |
| `0` | 通過檢查 |
| `1` | 發現差異。結果寫入標準輸出，可選用 `--format json` 或 `--format markdown` |
| `2` | 命令、讀檔或輸入格式有誤。請查看標準錯誤輸出 |

## 檢查範圍

| 規則 | 判斷方式 |
| --- | --- |
| 缺少鍵或多餘鍵 | 整組物件缺少時，在第一個不存在的鍵回報一次 |
| 變數不符 | 支援 `{name}`、`{{name}}`、`${name}`、`%{name}`。名稱大小寫、括號格式及次數須一致，順序和括號內側的空白可以不同 |
| 空白譯文 | 原文有內容，譯文卻是空字串或只有空白 |
| 類型不符 | 例如物件變成字串、陣列變成 `null` |

最外層須為 UTF-8 JSON 物件。同一物件內的鍵不得重複。每份檔案上限 2 MiB、64 層巢狀結構及 50,000 個值，含物件和陣列本身。陣列依索引比對，報告使用 [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) 路徑，因此名為 `a.b` 的鍵與分兩層的 `a`、`b` 可以分辨。

本工具檢查結構與簡單變數。譯文是否自然、複數規則、ICU MessageFormat 和 printf 格式仍需另外確認。

## 開發與維護

[檢查工作流程](.github/workflows/checks.yml) 會執行測試、比對兩份介面翻譯，並建置單檔離線版。在本機執行 `node scripts/standalone.js`，再開啟 `dist/LocalePair.html` 即可試用。

修改翻譯、回報可重現的問題或提交修正前，請參閱[貢獻指南](CONTRIBUTING.md)。本專案採用 [MIT 授權](LICENSE)。
