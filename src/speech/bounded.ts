/** Narration may pace a visual move, but a failed audio worker must not lock it. */
export async function waitForNarration(speech: Promise<void>, cancel: () => void): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<void>(resolve => {
    timer = setTimeout(() => {
      try { cancel(); } finally { resolve(); }
    },10_000);
  });
  try { await Promise.race([speech.catch(() => {}),deadline]); }
  finally { clearTimeout(timer); }
}
