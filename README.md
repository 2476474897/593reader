# Reeden Desktop (macOS)

A full-featured local-first e-book & comic reader for macOS recreating [reeden.app](https://reeden.app/), with **all Free + Lifetime Pro features unlocked**.

## Features Included

- **All-Format Engine**: EPUB (publisher CSS & embedded assets), PDF (with **Pro PDF Text Reflow** & margin cropping), TXT (UTF-8/GB18030/UTF-16 auto-detect & smart chapter splitting), MOBI/AZW/AZW3, Markdown, DOCX, HTML, RTF, and CBZ/CBR comics.
- **Editorial Typography & Layout**: Two-Page Spread (Pro), Single Page, Continuous Scroll, **Vertical Classical Chinese (`vertical-rl`)** with ornamental frame, Simplified ↔ Traditional Chinese conversion, Custom Font Import (`.ttf`/`.otf`/`.woff2`), 4 in-place Pop-up Footnote styles (`Paper`, `Bubble`, `Sticky`, `Classic`).
- **Themes & Dynamic Effects**: 10+ reading themes (Default Paper, Warm Sepia, Pure White, Sage Classical, Card Blue, Clay, E-ink, Obsidian Night, AMOLED, Midnight) + Pro Dynamic Effects (Snow, Rain, Leaves, Meteors).
- **Library & Bookshelf**: 5 view modes (Grid, Compact, List, Card, Spine), Unlimited Tags & Categories, Private Bookshelf (PIN-locked), Batch Cleanup & Deduplication, OPDS Cloud Library browser.
- **Notes, Vocabulary & Analytics**: Multi-color highlights & underlines, Note Roaming, Export to Markdown, Shareable Quote Card PNG generator, Reading Heatmap Calendar, 24h Distribution, Annual Reading Report Poster.
- **Pro Tools**: Replace & Auto-Highlight Regex Rules, Built-in Chapter Editor, System TTS Read Aloud with Sleep Timer, Auto-Read, Multi-Device Sync (iCloud Drive / WebDAV / Local Folder), AI Reading Assistant (OpenAI-compatible & Native Claude), and Built-in Streamable HTTP **MCP Server** (`http://127.0.0.1:28890/mcp`).

## Development & Packaging

```bash
npm install
npm run dev          # Run in development mode
npm run build        # Build web + electron
npm run package:mac  # Build macOS .dmg installer locally
```

## Automated macOS DMG Build on GitHub

Push to `main` or push a version tag (`git tag v2.0.0 && git push --tags`) to trigger `.github/workflows/build-macos.yml`, which compiles and uploads Apple Silicon (`arm64`) and Intel (`x64`) `.dmg` and `.zip` installers.
