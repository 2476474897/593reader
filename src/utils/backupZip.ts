import JSZip from 'jszip';
import { LibraryState } from '../types';
import { readBookBinaryIdb, saveBookBinaryIdb } from './mobileStorage';

export async function exportFullBackupZip(state: LibraryState): Promise<{ ok: boolean; message: string }> {
  try {
    const zip = new JSZip();
    zip.file('library.json', JSON.stringify(state, null, 2));

    const booksFolder = zip.folder('books');
    let bundledFiles = 0;

    for (const book of state.books) {
      if (book.isSample) continue;
      try {
        const data = window.reedenAPI
          ? await window.reedenAPI.readBookFile(book.id, book.format)
          : await readBookBinaryIdb(book.id);
        if (data && data.length > 0 && booksFolder) {
          booksFolder.file(`${book.id}.${book.format}`, data);
          bundledFiles++;
        }
      } catch {
        // skip missing file
      }
    }

    const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const fileName = `reeden-backup-${new Date().toISOString().slice(0, 10)}.zip`;

    if (window.reedenAPI) {
      const saved = await window.reedenAPI.saveExportFile(fileName, bytes, true);
      if (!saved) return { ok: false, message: '已取消导出' };
      return { ok: true, message: `已导出完整备份（含 ${bundledFiles} 本书籍文件与全部配置）：${fileName}` };
    }

    // Mobile / iOS / Android: try Web Share API first (lets iPhone save to Files / AirDrop / WeChat), fallback to download
    const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
      type: 'application/zip',
    });
    const file = new File([blob], fileName, { type: 'application/zip' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'Reeden Full Backup',
        files: [file],
      });
      return { ok: true, message: `已分享/导出完整备份（含 ${bundledFiles} 本书籍文件与全部配置）` };
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { ok: true, message: `已导出完整备份（含 ${bundledFiles} 本书籍文件与全部配置）：${fileName}` };
  } catch (err: any) {
    return { ok: false, message: err?.message || '导出备份失败' };
  }
}

export async function importFullBackupZip(
  zipBytes: Uint8Array
): Promise<{ ok: boolean; state?: Partial<LibraryState>; restoredFiles: number; message: string }> {
  try {
    const zip = await JSZip.loadAsync(zipBytes);
    const jsonFile = zip.file('library.json');
    if (!jsonFile) {
      return { ok: false, restoredFiles: 0, message: '备份包无效：未找到 library.json' };
    }

    const parsed: Partial<LibraryState> = JSON.parse(await jsonFile.async('text'));
    let restoredFiles = 0;

    const bookEntries = Object.keys(zip.files).filter((k) => k.startsWith('books/') && !zip.files[k].dir);
    for (const key of bookEntries) {
      const fileName = key.replace(/^books\//, '');
      const dotIdx = fileName.lastIndexOf('.');
      if (dotIdx === -1) continue;
      const bookId = fileName.slice(0, dotIdx);
      const ext = fileName.slice(dotIdx + 1).toLowerCase();
      const data = await zip.files[key].async('uint8array');
      if (window.reedenAPI) {
        await window.reedenAPI.saveBookFile(bookId, ext, data);
      } else {
        await saveBookBinaryIdb(bookId, data);
      }
      restoredFiles++;
    }

    return {
      ok: true,
      state: parsed,
      restoredFiles,
      message: `恢复成功！已导入 ${parsed.books?.length || 0} 本书目（含 ${restoredFiles} 个电子书文件）及全部阅读进度与设置。`,
    };
  } catch (err: any) {
    return { ok: false, restoredFiles: 0, message: err?.message || '导入备份包失败' };
  }
}
