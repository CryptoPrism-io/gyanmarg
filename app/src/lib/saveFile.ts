import { isNative } from '@/native/platform';

/**
 * Hands a file to the reader. A browser downloads it. An app web view ignores download links, so the app opens the
 * phone's share sheet, where "Save to Files" or Drive keeps it. Resolves false when the reader closes that sheet.
 */
export async function saveFile(file: File): Promise<boolean> {
  if (isNative) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') return false;
      throw error;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
