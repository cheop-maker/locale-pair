![LocalePair — Check JSON translations for missing keys and broken placeholders](assets/cover.en.svg)

**[Try the live demo](https://cheop-maker.github.io/locale-pair/?lang=en)** · [繁體中文](README.zh-Hant.md) · [Test results](https://github.com/cheop-maker/locale-pair/actions/workflows/checks.yml) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)

When a translator changes `{count}` to `{total}`, both files can still be valid JSON. **LocalePair** finds the mismatch, shows the line on each side and helps you check the fix before merging.

Use the browser tool for a side-by-side review or run the same checks in CI. Both work offline, with no package installation, API key or account.

## Try it in a minute

1. [Open the live example](https://cheop-maker.github.io/locale-pair/?lang=en). To work offline, [download the ZIP](https://github.com/cheop-maker/locale-pair/archive/refs/heads/main.zip), extract it and open `docs/index.html` in a browser.
2. The included English and Traditional Chinese files produce **four issues**. Expand `home.inbox` and choose **Go to translation** to select the value on line 4.
3. Choose **Examples → Corrected translation**. The result changes to **0 issues**. Use **Check this app’s UI** to compare the project's own [English](locales/en.json) and [Traditional Chinese](locales/zh-Hant.json) strings.

[![LocalePair showing the two JSON editors, a placeholder mismatch, an empty translation, a missing key and an extra key](assets/preview.en.png)](https://cheop-maker.github.io/locale-pair/?lang=en)

Drop a JSON file into each editor or paste text, then press **Ctrl / ⌘ + Enter**. Edits live in memory and a refresh discards them. Export a JSON or Markdown report to share findings. Reports include paths, positions, types and affected placeholder names, so check those before sharing. They omit full translation values.

## Command line

Use Node.js 20 or later from the project directory. The first command intentionally exits with status 1.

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

```sh
node bin/locale-pair.js examples/en.json examples/zh-Hant.fixed.json
node bin/locale-pair.js --format json locales/en.json locales/zh-Hant.json
node --test
```

| Exit | Meaning |
| --- | --- |
| `0` | Checks passed |
| `1` | Differences found. Read stdout, or use `--format json` or `--format markdown` |
| `2` | Invalid command, unreadable file or malformed input. Read stderr |

## What gets checked

| Rule | Example |
| --- | --- |
| Missing or extra keys | A whole missing subtree counts once at the first absent key |
| Placeholders | `{name}`, `{{name}}`, `${name}` and `%{name}` preserve delimiters, case and count. Order and inner padding can vary |
| Empty translations | A nonblank source becomes an empty or whitespace-only string |
| Type changes | An object becomes a string, or an array becomes `null` |

Files must be UTF-8 JSON objects, up to 2 MiB each, with unique keys, at most 64 levels of nesting and 50,000 values including containers. Arrays compare by index. Reports use [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) paths to distinguish a key called `a.b` from nested `a` and `b`.

This checks structure and simple named variables. Review wording, plural rules, ICU MessageFormat and printf patterns separately. A passing result cannot establish translation accuracy.

## Development

[The checks workflow](.github/workflows/checks.yml) runs the test suite, compares the two UI locales and builds one offline HTML file. To reproduce the build, run `node scripts/standalone.js` and open `dist/LocalePair.html`.

See [the contribution guide](CONTRIBUTING.md) for the source layout, editing translations and reporting a reproducible issue. [MIT licensed](LICENSE).
