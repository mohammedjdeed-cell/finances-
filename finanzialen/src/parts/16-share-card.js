    // ---- Share the month: a 1080×1080 picture card (where the phone can share files) plus a short text ----
    // The card always has the dark look, whatever the app theme, so it reads the same wherever it's posted.
    // rows: [[label, amount, 'in' | 'out' | 'left' | 'over']], top: [{ name, v, color }].
    // Returns 'shared', 'cancelled', 'copied', or the text itself when even copying failed.
    const SHARE_CARD = { from: '#111318', to: '#0b1a2e', label: '#8b93a5', title: '#ffffff', text: '#e5e7eb', out: '#f1f3f7' };
    const shareMonthCard = async ({ title, house, rows, top, topLabel, rtl, fmt }) => {
      const text = [`${house} · ${title}`, ...rows.map(([lab, v]) => `${lab}: ${fmt(v)}`),
        top.length ? `${topLabel}: ${top.map(x => `${x.name} ${fmt(x.v)}`).join(', ')}` : ''].filter(Boolean).join('\n');
      const tone = { in: COLOR.income, out: SHARE_CARD.out, left: COLOR.accent, over: COLOR.expense };
      let file = null;
      try {
        const W = 1080, H = 1080, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        const g = cv.getContext('2d');
        g.direction = rtl ? 'rtl' : 'ltr'; g.textAlign = rtl ? 'right' : 'left';
        const X = rtl ? W - 80 : 80, font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
        const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, SHARE_CARD.from); bg.addColorStop(1, SHARE_CARD.to); g.fillStyle = bg; g.fillRect(0, 0, W, H);
        g.fillStyle = SHARE_CARD.label; g.font = font(600, 34); g.fillText(house, X, 120);
        g.fillStyle = SHARE_CARD.title; g.font = font(800, 76); g.fillText(title, X, 210);
        rows.forEach(([lab, v, kind], i) => {
          const y = 330 + i * 120;
          g.fillStyle = SHARE_CARD.label; g.font = font(500, 32); g.fillText(lab, X, y);
          g.fillStyle = tone[kind] || SHARE_CARD.out; g.font = font(800, 60); g.fillText(fmt(v), X, y + 66);
        });
        if (top.length) {
          const max = top[0].v;
          g.fillStyle = SHARE_CARD.label; g.font = font(600, 30); g.fillText(topLabel, X, 740);
          top.forEach((x, i) => {
            const y = 780 + i * 70, bw = Math.max(16, (W - 160) * 0.55 * (x.v / max));
            g.fillStyle = x.color; g.beginPath();
            const bx = rtl ? W - 80 - bw : 80;
            if (g.roundRect) g.roundRect(bx, y, bw, 22, 11); else g.rect(bx, y, bw, 22);
            g.fill();
            g.fillStyle = SHARE_CARD.text; g.font = font(500, 28);
            g.fillText(`${x.name} · ${fmt(x.v)}`, rtl ? bx - 20 : bx + bw + 20, y + 21);
          });
        }
        const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
        if (blob) file = new File([blob], `${title.replace(/\s+/g, '-')}.png`, { type: 'image/png' });
      } catch (e) {}
      try {
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title }); return 'shared'; }
        if (navigator.share) { await navigator.share({ text, title }); return 'shared'; }
      } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
      try { await navigator.clipboard.writeText(text); return 'copied'; } catch (e) { return text; }
    };
