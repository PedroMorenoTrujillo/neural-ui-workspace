/** Attempt a browser clipboard write while the initiating click is still active. */
export function writeClipboardText(document: Document, text: string): Promise<void> | null {
  try {
    const clipboard = document.defaultView?.navigator.clipboard;
    return clipboard ? clipboard.writeText(text) : null;
  } catch (error) {
    return Promise.reject(error);
  }
}
