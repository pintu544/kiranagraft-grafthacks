export async function copyElementText(element, {
  clipboard = globalThis.navigator?.clipboard,
  documentRef = globalThis.document,
} = {}) {
  const text = element?.innerText ?? element?.textContent ?? '';
  if (!text) return false;

  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // Continue to the selection based fallback for restricted contexts.
    }
  }

  if (!documentRef?.createRange || !documentRef?.execCommand) return false;
  const selection = documentRef.getSelection?.();
  const previousRanges = [];
  if (selection) {
    for (let index = 0; index < selection.rangeCount; index += 1) previousRanges.push(selection.getRangeAt(index));
  }
  try {
    const range = documentRef.createRange();
    range.selectNodeContents(element);
    selection?.removeAllRanges();
    selection?.addRange(range);
    return documentRef.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    if (selection) {
      selection.removeAllRanges();
      previousRanges.forEach(range => selection.addRange(range));
    }
  }
}
