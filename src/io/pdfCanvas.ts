// Export PDF: una sola tela per misurare i testi e pause per lasciare aggiornare l'interfaccia.

/**
 * svg2pdf misura la larghezza di ogni testo creando ogni volta una tela (canvas) nuova: decine di migliaia
 * in un progetto grande, che pesano sulla memoria grafica e rallentano ogni export più del precedente.
 * Durante l'export tutte le richieste di una tela ricevono la stessa; restituisce la funzione che rimette le cose a posto.
 */
export function shareCanvas(): () => void {
  if (typeof document === 'undefined') return () => {};
  const orig = document.createElement, own = Object.prototype.hasOwnProperty.call(document, 'createElement');
  let canvas: HTMLElement | undefined;
  document.createElement = function (this: Document, tag: string, o?: ElementCreationOptions) {
    if (typeof tag === 'string' && tag.toLowerCase() === 'canvas') return (canvas ??= orig.call(document, 'canvas'));
    return orig.call(this, tag, o);
  } as typeof document.createElement;
  return () => { if (own) document.createElement = orig; else delete (document as { createElement?: unknown }).createElement; };
}

/** Lascia respirare l'interfaccia (messaggio di avanzamento, clic) senza i ritardi dei timer nelle finestre in secondo piano */
export const yieldUi = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
