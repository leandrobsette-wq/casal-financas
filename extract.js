// Shared: turn pdf.js text content into lines (browser + node)
(function (root) {
  async function pdfToLines(pdfjs, data) {
    const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const items = tc.items.filter(i => i.str && i.str.trim() !== '').map(i => ({
        s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: Math.abs(i.transform[3]) || 8
      }));
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const rows = [];
      for (const it of items) {
        let r = rows.find(r => Math.abs(r.y - it.y) <= Math.max(1.5, it.h * 0.3));
        if (!r) { r = { y: it.y, items: [] }; rows.push(r); }
        r.items.push(it);
      }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) {
        r.items.sort((a, b) => a.x - b.x);
        let text = '', end = null;
        const cells = [];
        for (const it of r.items) {
          const gap = end === null ? 0 : it.x - end;
          if (end !== null && gap > it.h * 1.2) { text += '   '; cells.push({ x: it.x, s: it.s }); }
          else if (end !== null && gap > it.h * 0.15 && !text.endsWith(' ') && !it.s.startsWith(' ')) { text += ' '; cells[cells.length-1].s += ' ' + it.s; }
          else if (end === null) cells.push({ x: it.x, s: it.s });
          else cells[cells.length-1].s += it.s;
          text += it.s;
          end = it.x + it.w;
        }
        out.push({ page: p, y: r.y, text: text.replace(/\s+$/, ''), cells: cells.map(c => ({ x: c.x, s: c.s.trim() })) });
      }
    }
    return out;
  }
  root.pdfToLines = pdfToLines;
  if (typeof module !== 'undefined') module.exports = { pdfToLines };
})(typeof window !== 'undefined' ? window : globalThis);
