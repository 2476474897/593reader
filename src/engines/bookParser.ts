import JSZip from 'jszip';
import { marked } from 'marked';
import mammoth from 'mammoth';
import { BookFormat, ChapterItem, ComicPage } from '../types';

export interface ParsedBookResult {
  title?: string;
  author?: string;
  description?: string;
  coverDataUrl?: string;
  chapters: ChapterItem[];
  comicPages?: ComicPage[];
  wordCount: number;
}

export function stripHtml(html: string): string {
  const withBreaks = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(?:p|div|h[1-6]|li|blockquote|tr|section|article|header|footer|dd|dt)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const decoded = withBreaks
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rsquo;/gi, '’')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '…')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));

  return decoded
    .split('\n')
    .map((line) => line.replace(/[ \t\r\f\v]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Auto-detect UTF-8 / UTF-16 / GB18030 for TXT files */
export function decodeTextBuffer(data: Uint8Array): string {
  if (data.length >= 2) {
    if (data[0] === 0xff && data[1] === 0xfe) {
      return new TextDecoder('utf-16le').decode(data.slice(2));
    }
    if (data[0] === 0xfe && data[1] === 0xff) {
      return new TextDecoder('utf-16be').decode(data.slice(2));
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    try {
      return new TextDecoder('gb18030').decode(data);
    } catch {
      return new TextDecoder('utf-8').decode(data);
    }
  }
}

/** Smart TXT chapter splitter with regex detection & long-chapter splitting */
export function parseTxtContent(rawText: string, fallbackTitle: string, customRegex?: string): ParsedBookResult {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const defaultPattern =
    /^(?:第[一二三四五六七八九十百千万零〇\d]+[章节回卷部集节]|Chapter\s+\d+|CHAPTER\s+\d+|Part\s+\d+|序章|楔子|尾声|番外).*$/gm;
  const regex = customRegex ? new RegExp(customRegex, 'gm') : defaultPattern;

  const matches: Array<{ title: string; index: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(normalized)) !== null) {
    matches.push({ title: m[0].trim().slice(0, 80), index: m.index });
    if (matches.length > 5000) break;
  }

  const chapters: ChapterItem[] = [];
  if (matches.length === 0) {
    // Split into chunks of ~12,000 chars if huge
    const chunkSize = 12000;
    for (let i = 0; i < normalized.length; i += chunkSize) {
      const slice = normalized.slice(i, i + chunkSize);
      const html = slice
        .split(/\n+/)
        .filter((l) => l.trim())
        .map((l) => `<p>${escapeHtml(l.trim())}</p>`)
        .join('\n');
      chapters.push({
        id: `txt_${chapters.length}`,
        title: chapters.length === 0 ? fallbackTitle : `Part ${chapters.length + 1}`,
        contentHtml: html || '<p></p>',
        plainText: slice,
      });
    }
  } else {
    if (matches[0].index > 80) {
      const preface = normalized.slice(0, matches[0].index).trim();
      if (preface) {
        chapters.push({
          id: 'txt_preface',
          title: '序 / Preface',
          contentHtml: preface
            .split(/\n+/)
            .map((l) => `<p>${escapeHtml(l.trim())}</p>`)
            .join('\n'),
          plainText: preface,
        });
      }
    }
    for (let i = 0; i < matches.length; i++) {
      const start = matches[i].index;
      const end = i + 1 < matches.length ? matches[i + 1].index : normalized.length;
      const body = normalized.slice(start, end).trim();
      const lines = body.split(/\n+/).filter((l) => l.trim());
      const heading = lines.shift() || matches[i].title;
      const html = `<h2 class="chapter-heading">${escapeHtml(heading)}</h2>\n${lines
        .map((l) => `<p>${escapeHtml(l.trim())}</p>`)
        .join('\n')}`;
      chapters.push({
        id: `txt_${i}`,
        title: matches[i].title,
        contentHtml: html,
        plainText: body,
      });
    }
  }

  return {
    title: fallbackTitle,
    chapters: chapters.length ? chapters : [{ id: 'empty', title: fallbackTitle, contentHtml: '<p>(Empty)</p>', plainText: '' }],
    wordCount: normalized.length,
  };
}

function resolveRelativePath(baseDir: string, href: string): string {
  const clean = href.split('#')[0];
  const parts = (baseDir ? `${baseDir}/${clean}` : clean).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/');
}

function findZipFile(zip: JSZip, targetPath: string): JSZip.JSZipObject | null {
  const candidates = [targetPath];
  try {
    const decoded = decodeURIComponent(targetPath);
    if (decoded !== targetPath) candidates.push(decoded);
  } catch {
    // ignore malformed URI
  }
  for (const c of candidates) {
    const exact = zip.file(c);
    if (exact) return exact;
    const stripped = c.replace(/^\/+/, '');
    const exact2 = zip.file(stripped);
    if (exact2) return exact2;
  }
  const lowerTargets = new Set(candidates.map((c) => c.replace(/^\/+/, '').toLowerCase()));
  for (const key of Object.keys(zip.files)) {
    if (lowerTargets.has(key.toLowerCase())) return zip.files[key];
  }
  return null;
}

function getByLocalName(doc: Document, localName: string): Element[] {
  const all = Array.from(doc.getElementsByTagName('*'));
  return all.filter((el) => el.localName?.toLowerCase() === localName.toLowerCase());
}

/** Full EPUB parser preserving publisher styles, images, TOC, and inline footnotes */
export async function parseEpubBuffer(data: Uint8Array, fallbackTitle: string): Promise<ParsedBookResult> {
  const zip = await JSZip.loadAsync(data);
  const parser = new DOMParser();

  // 1. Find OPF via META-INF/container.xml
  let opfPath = '';
  const containerFile = findZipFile(zip, 'META-INF/container.xml');
  if (containerFile) {
    const xml = parser.parseFromString(await containerFile.async('text'), 'application/xml');
    const rootfile = getByLocalName(xml, 'rootfile')[0];
    opfPath = rootfile?.getAttribute('full-path') || '';
  }
  if (!opfPath) {
    const found = Object.keys(zip.files).find((k) => k.toLowerCase().endsWith('.opf'));
    if (found) opfPath = found;
  }

  let title = fallbackTitle;
  let author = 'Unknown';
  let description = '';
  let coverDataUrl: string | undefined;
  let combinedCss = '';
  const chapterPaths: string[] = [];

  const opfFile = opfPath ? findZipFile(zip, opfPath) : null;
  if (opfFile) {
    const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
    const opfXml = parser.parseFromString(await opfFile.async('text'), 'application/xml');

    title = getByLocalName(opfXml, 'title')[0]?.textContent?.trim() || fallbackTitle;
    author = getByLocalName(opfXml, 'creator')[0]?.textContent?.trim() || 'Unknown';
    description = getByLocalName(opfXml, 'description')[0]?.textContent?.trim() || '';

    const manifest = new Map<string, { href: string; mediaType: string; properties?: string }>();
    for (const item of getByLocalName(opfXml, 'item')) {
      const id = item.getAttribute('id') || '';
      const href = item.getAttribute('href') || '';
      const mediaType = item.getAttribute('media-type') || '';
      const properties = item.getAttribute('properties') || '';
      if (id && href) manifest.set(id, { href, mediaType, properties });
    }

    // Extract cover if present
    let coverItem = Array.from(manifest.values()).find((m) => m.properties?.includes('cover-image'));
    if (!coverItem) {
      const metaCover = getByLocalName(opfXml, 'meta')
        .find((m) => m.getAttribute('name') === 'cover')
        ?.getAttribute('content');
      if (metaCover && manifest.has(metaCover)) coverItem = manifest.get(metaCover);
    }
    if (coverItem) {
      const coverFull = resolveRelativePath(opfDir, coverItem.href);
      const cf = findZipFile(zip, coverFull);
      if (cf) {
        const b64 = await cf.async('base64');
        coverDataUrl = `data:${coverItem.mediaType || 'image/jpeg'};base64,${b64}`;
      }
    }

    // Build real TOC title map from EPUB 3 nav.xhtml and EPUB 2 toc.ncx
    const tocTitleMap = new Map<string, string>();
    const registerTocTitle = (baseDir: string, href: string, label: string) => {
      const cleanLabel = label.replace(/\s+/g, ' ').trim();
      if (!cleanLabel || !href) return;
      const full = resolveRelativePath(baseDir, href);
      const key = full.toLowerCase();
      if (!tocTitleMap.has(key)) tocTitleMap.set(key, cleanLabel);
      try {
        const decodedKey = decodeURIComponent(full).toLowerCase();
        if (!tocTitleMap.has(decodedKey)) tocTitleMap.set(decodedKey, cleanLabel);
      } catch {
        // ignore
      }
    };

    // Parse EPUB 2 toc.ncx
    const ncxItem = Array.from(manifest.values()).find(
      (m) => m.mediaType === 'application/x-dtbncx+xml' || m.href.toLowerCase().endsWith('.ncx')
    );
    if (ncxItem) {
      const ncxFull = resolveRelativePath(opfDir, ncxItem.href);
      const ncxFile = findZipFile(zip, ncxFull);
      if (ncxFile) {
        const ncxDir = ncxFull.includes('/') ? ncxFull.slice(0, ncxFull.lastIndexOf('/')) : '';
        const ncxXml = parser.parseFromString(await ncxFile.async('text'), 'application/xml');
        for (const np of getByLocalName(ncxXml, 'navPoint')) {
          const textEl = Array.from(np.getElementsByTagName('*')).find((e) => e.localName?.toLowerCase() === 'text');
          const contentEl = Array.from(np.getElementsByTagName('*')).find((e) => e.localName?.toLowerCase() === 'content');
          const src = contentEl?.getAttribute('src') || '';
          const label = textEl?.textContent || '';
          registerTocTitle(ncxDir, src, label);
        }
      }
    }

    // Parse EPUB 3 nav.xhtml
    const navItem = Array.from(manifest.values()).find((m) => m.properties?.includes('nav'));
    if (navItem) {
      const navFull = resolveRelativePath(opfDir, navItem.href);
      const navFile = findZipFile(zip, navFull);
      if (navFile) {
        const navDir = navFull.includes('/') ? navFull.slice(0, navFull.lastIndexOf('/')) : '';
        const navDoc = parser.parseFromString(await navFile.async('text'), 'text/html');
        navDoc.querySelectorAll('nav a[href]').forEach((a) => {
          registerTocTitle(navDir, a.getAttribute('href') || '', a.textContent || '');
        });
      }
    }

    // Extract spine order
    for (const ref of getByLocalName(opfXml, 'itemref')) {
      const idref = ref.getAttribute('idref');
      if (idref && manifest.has(idref)) {
        const m = manifest.get(idref)!;
        chapterPaths.push(resolveRelativePath(opfDir, m.href));
      }
    }

    // Store tocTitleMap on closure
    (parseEpubBuffer as any)._lastTocMap = tocTitleMap;

    // Load CSS stylesheets from manifest
    for (const m of manifest.values()) {
      if (m.mediaType === 'text/css' || m.href.toLowerCase().endsWith('.css')) {
        const cssFile = findZipFile(zip, resolveRelativePath(opfDir, m.href));
        if (cssFile) {
          const cssText = await cssFile.async('text');
          combinedCss += `\n/* ${m.href} */\n${cssText}\n`;
        }
      }
    }
  }

  // Fallback: if spine produced no files, scan all xhtml/html files in the EPUB archive
  const resolvedFiles: Array<{ path: string; file: JSZip.JSZipObject }> = [];
  for (const p of chapterPaths) {
    const f = findZipFile(zip, p);
    if (f && !f.dir) resolvedFiles.push({ path: f.name, file: f });
  }
  if (resolvedFiles.length === 0) {
    const htmlKeys = Object.keys(zip.files)
      .filter((k) => !zip.files[k].dir && /\.(xhtml|html|htm)$/i.test(k) && !k.startsWith('__MACOSX'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    for (const k of htmlKeys) {
      resolvedFiles.push({ path: k, file: zip.files[k] });
    }
  }

  const chapters: ChapterItem[] = [];
  let totalWords = 0;

  for (let i = 0; i < resolvedFiles.length; i++) {
    const { path: fullPath, file } = resolvedFiles[i];
    const rawHtml = await file.async('text');
    const doc = parser.parseFromString(rawHtml, 'text/html');

    // Inline images as data URLs
    const chapterDir = fullPath.includes('/') ? fullPath.slice(0, fullPath.lastIndexOf('/')) : '';
    const imgs = Array.from(doc.querySelectorAll('img'));
    for (const img of imgs) {
      const src = img.getAttribute('src');
      if (src && !src.startsWith('data:') && !src.startsWith('http')) {
        const imgPath = resolveRelativePath(chapterDir, src);
        const imgFile = findZipFile(zip, imgPath);
        if (imgFile) {
          const ext = imgPath.split('.').pop()?.toLowerCase() || 'png';
          const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'svg' ? 'image/svg+xml' : `image/${ext}`;
          img.setAttribute('src', `data:${mime};base64,${await imgFile.async('base64')}`);
        }
      }
    }

    // Detect footnotes (<aside epub:type="footnote"> or links to #fn...)
    const footnotes: Record<string, string> = {};
    doc.querySelectorAll('aside, [id^="fn"], [id^="note"], [id^="footnote"]').forEach((el) => {
      const id = el.getAttribute('id');
      if (id && el.textContent?.trim()) {
        footnotes[id] = el.textContent.trim();
      }
    });
    doc.querySelectorAll('a[href^="#"]').forEach((a, idx) => {
      const targetId = (a.getAttribute('href') || '').slice(1);
      if (footnotes[targetId]) {
        const sup = doc.createElement('sup');
        sup.className = 'reeden-fn';
        sup.setAttribute('data-fn', targetId);
        sup.textContent = a.textContent?.replace(/[\[\]]/g, '').trim() || String(idx + 1);
        a.replaceWith(sup);
      }
    });

    const tocMap: Map<string, string> = (parseEpubBuffer as any)._lastTocMap || new Map();
    const tocTitle = tocMap.get(fullPath.toLowerCase());
    const bodyHeading = doc.body?.querySelector('h1, h2, h3, h4')?.textContent?.replace(/\s+/g, ' ').trim();
    const firstPara = doc.body?.querySelector('p, div')?.textContent?.replace(/\s+/g, ' ').trim();
    const cleanFirstPara = firstPara && firstPara.length >= 2 && firstPara.length <= 50 ? firstPara : '';
    const headTitle = doc.querySelector('title')?.textContent?.replace(/\s+/g, ' ').trim();
    const isGenericTitle = (s?: string) => !s || /^chapter\s*\d+(\s*-\s*\d+)?$/i.test(s) || /^index$/i.test(s);
    const chTitle =
      tocTitle ||
      (!isGenericTitle(bodyHeading) ? bodyHeading : '') ||
      cleanFirstPara ||
      (!isGenericTitle(headTitle) ? headTitle : '') ||
      `第 ${i + 1} 章`;
    const bodyHtml = doc.body?.innerHTML || rawHtml;
    const plain = stripHtml(bodyHtml);
    totalWords += plain.length;

    chapters.push({
      id: `epub_ch_${i}`,
      title: chTitle.slice(0, 80),
      href: fullPath,
      contentHtml: combinedCss ? `<style scoped>${combinedCss}</style>${bodyHtml}` : bodyHtml,
      plainText: plain,
      footnotes,
    });
  }

  return {
    title,
    author,
    description,
    coverDataUrl,
    chapters: chapters.length ? chapters : [{ id: 'ch0', title, contentHtml: '<p>(No readable content)</p>', plainText: '' }],
    wordCount: totalWords,
  };
}

/** CBZ Comic Archive parser */
export async function parseCbzBuffer(data: Uint8Array, fallbackTitle: string): Promise<ParsedBookResult> {
  const zip = await JSZip.loadAsync(data);
  const imageFiles = Object.keys(zip.files)
    .filter((k) => !zip.files[k].dir && /\.(jpe?g|png|webp|gif)$/i.test(k) && !k.startsWith('__MACOSX'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const comicPages: ComicPage[] = [];
  for (let i = 0; i < imageFiles.length; i++) {
    const name = imageFiles[i];
    const ext = name.split('.').pop()?.toLowerCase() || 'jpeg';
    const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
    const b64 = await zip.files[name].async('base64');
    comicPages.push({
      index: i,
      name,
      dataUrl: `data:${mime};base64,${b64}`,
    });
  }

  return {
    title: fallbackTitle,
    coverDataUrl: comicPages[0]?.dataUrl,
    chapters: [
      {
        id: 'comic_all',
        title: `${fallbackTitle} (${comicPages.length} pages)`,
        contentHtml: '',
        plainText: '',
      },
    ],
    comicPages,
    wordCount: comicPages.length,
  };
}

/** Basic PalmDOC / MOBI / AZW3 text extractor */
export function parseMobiBuffer(data: Uint8Array, fallbackTitle: string): ParsedBookResult {
  // PalmDB header: 78 bytes, numRecords at offset 76 (uint16 BE)
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let extractedText = '';
  try {
    const numRecords = view.getUint16(76, false);
    const offsets: number[] = [];
    for (let i = 0; i < numRecords; i++) {
      offsets.push(view.getUint32(78 + i * 8, false));
    }
    const rec0Start = offsets[0];
    const compression = view.getUint16(rec0Start, false);
    const textRecordCount = view.getUint16(rec0Start + 8, false);

    const chunks: Uint8Array[] = [];
    for (let i = 1; i <= Math.min(textRecordCount, numRecords - 1); i++) {
      const start = offsets[i];
      const end = i + 1 < offsets.length ? offsets[i + 1] : data.length;
      const rec = data.slice(start, end);
      if (compression === 1) {
        chunks.push(rec);
      } else if (compression === 2) {
        // PalmDOC LZ77 decompression
        const out: number[] = [];
        let p = 0;
        while (p < rec.length) {
          const c = rec[p++];
          if (c >= 1 && c <= 8) {
            for (let k = 0; k < c && p < rec.length; k++) out.push(rec[p++]);
          } else if (c <= 0x7f) {
            out.push(c);
          } else if (c >= 0xc0) {
            out.push(0x20);
            out.push(c ^ 0x80);
          } else {
            if (p >= rec.length) break;
            const next = rec[p++];
            const pair = (c << 8) | next;
            const dist = (pair >> 3) & 0x7ff;
            const len = (pair & 7) + 3;
            for (let k = 0; k < len; k++) {
              const srcIdx = out.length - dist;
              out.push(srcIdx >= 0 ? out[srcIdx] : 0x20);
            }
          }
        }
        chunks.push(new Uint8Array(out));
      }
    }
    const totalLen = chunks.reduce((a, b) => a + b.length, 0);
    const merged = new Uint8Array(totalLen);
    let off = 0;
    for (const ch of chunks) {
      merged.set(ch, off);
      off += ch.length;
    }
    extractedText = decodeTextBuffer(merged);
  } catch {
    extractedText = decodeTextBuffer(data).replace(/[^\x20-\x7E\u4e00-\u9fff\n]/g, '');
  }

  const isHtml = /<(html|body|p|div|br)/i.test(extractedText);
  if (isHtml) {
    const plain = stripHtml(extractedText);
    return {
      title: fallbackTitle,
      chapters: [{ id: 'mobi_0', title: fallbackTitle, contentHtml: extractedText, plainText: plain }],
      wordCount: plain.length,
    };
  }
  return parseTxtContent(extractedText, fallbackTitle);
}

/** Universal parser dispatcher */
export async function parseBookBuffer(
  data: Uint8Array,
  format: BookFormat,
  fallbackTitle: string
): Promise<ParsedBookResult> {
  if (format === 'epub') {
    return parseEpubBuffer(data, fallbackTitle);
  }
  if (format === 'cbz' || format === 'cbr') {
    return parseCbzBuffer(data, fallbackTitle);
  }
  if (format === 'txt') {
    return parseTxtContent(decodeTextBuffer(data), fallbackTitle);
  }
  if (format === 'md') {
    const text = decodeTextBuffer(data);
    const html = await marked.parse(text);
    return {
      title: fallbackTitle,
      chapters: [{ id: 'md_0', title: fallbackTitle, contentHtml: html, plainText: stripHtml(html) }],
      wordCount: text.length,
    };
  }
  if (format === 'html') {
    const html = decodeTextBuffer(data);
    return {
      title: fallbackTitle,
      chapters: [{ id: 'html_0', title: fallbackTitle, contentHtml: html, plainText: stripHtml(html) }],
      wordCount: stripHtml(html).length,
    };
  }
  if (format === 'docx') {
    const res = await mammoth.convertToHtml({ arrayBuffer: new Uint8Array(data).buffer });
    return {
      title: fallbackTitle,
      chapters: [{ id: 'docx_0', title: fallbackTitle, contentHtml: res.value, plainText: stripHtml(res.value) }],
      wordCount: stripHtml(res.value).length,
    };
  }
  if (format === 'rtf') {
    const raw = decodeTextBuffer(data);
    const plain = raw
      .replace(/\\par[d]?/g, '\n')
      .replace(/\{\\[^{}]+\}/g, '')
      .replace(/\\[a-z]+\d* ?/gi, '')
      .replace(/[{}]/g, '')
      .trim();
    return parseTxtContent(plain, fallbackTitle);
  }
  if (format === 'mobi' || format === 'azw' || format === 'azw3') {
    return parseMobiBuffer(data, fallbackTitle);
  }
  // PDF is rendered via PdfReader component directly with pdfjs-dist
  return {
    title: fallbackTitle,
    chapters: [{ id: 'pdf_0', title: fallbackTitle, contentHtml: '', plainText: '' }],
    wordCount: 0,
  };
}
