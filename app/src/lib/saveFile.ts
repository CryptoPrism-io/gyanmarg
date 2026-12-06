import { isNative } from '@/native/platform';

/**
 * Hands a file to the reader. A browser downloads it. An app web view ignores download links, so the app opens the
 * phone's share sheet, where "Save to Files" or Drive keeps it.
 */
export async function saveFile(file: File): Promise<void> {
  if (isNative) {
    await navigator.share({ files: [file] }).catch((error: unknown) => {
      if ((error as DOMException)?.name !== 'AbortError') throw error;
    });
    return;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
