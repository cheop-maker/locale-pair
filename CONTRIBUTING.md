# Contributing to LocalePair

English and Traditional Chinese issues and pull requests are welcome. Use synthetic examples in public reports. Translation keys, file names and screenshots can contain internal information.

## Reproduce a problem

Include the smallest pair of JSON objects that shows the problem, the expected result and what happened. For browser reports, add the browser version and interface language. For the CLI, include `node --version`, the command and the exit status.

## Make a change

Use Node.js 20 or newer. There are no third-party runtime or test dependencies.

| Area | Files |
| --- | --- |
| JSON parser, rules, report formats | `docs/core.js` |
| Web interface | `docs/index.html`, `docs/style.css`, `docs/app.js`, `docs/ui.js`, `docs/editor.js`, `docs/report.js` |
| Interface strings and sample files | `locales/` and `examples/` |
| CLI and regression tests | `bin/locale-pair.js` and `test/` |

1. For a bug fix, add a regression test that reproduces the failure.
2. Keep both interface translations in sync. If you edit `locales/` or `examples/`, run `node scripts/data.js` and include the updated `docs/data.js`. This lets the app run from disk.
3. Run the commands below. Check that the intentionally broken example in the README still produces the documented output.
4. For browser changes, open both `docs/index.html` and `dist/LocalePair.html`. Check the two languages, keyboard navigation, narrow screens, file import and report export. Confirm the corrected example passes.
5. Summarize the change and the tests you ran in the pull request. Include before-and-after screenshots for visual changes.

```sh
node --test
node bin/locale-pair.js locales/en.json locales/zh-Hant.json
node scripts/standalone.js
```

## Publish a web update

Send changes to `main`. After the checks pass, maintainers can publish the contents of that commit’s `docs/` directory at the root of `gh-pages`, including `.nojekyll`. Verify the [English](https://cheop-maker.github.io/locale-pair/?lang=en) and [Traditional Chinese](https://cheop-maker.github.io/locale-pair/?lang=zh-Hant) examples after deployment. The initial sample should show four issues and the corrected sample should pass.

## 繁體中文

歡迎用中文或英文回報問題、提出修正。請用可重現的虛構資料，避免公開原始客戶文案、內部鍵名或機密檔名。

- 回報問題時，請附兩份最小 JSON 範例、預期結果、實際結果及瀏覽器或 Node.js 版本。
- 修正錯誤時，先加入能重現問題的測試。修改 `locales/` 或 `examples/` 後，請執行 `node scripts/data.js`，一併提交更新的 `docs/data.js`。
- 執行上面的三個命令。若改動網頁，請確認中文和英文、窄螢幕、鍵盤操作、檔案匯入與報告匯出都能使用，並附上實際測試結果。
- 請向 `main` 分支提交變更。檢查通過後，維護者可將該次提交的 `docs/` 內容（含 `.nojekyll`）發布至 `gh-pages` 根目錄。部署完成後，確認兩種語言的預設範例都顯示 4 個問題，修正範例則通過檢查。
