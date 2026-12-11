    function ItemIcon({ spec, tint = COLOR.muted, size = 28 }) {
      const box = { width: size, height: size, minWidth: size };
      const [failed, setFailed] = useState(false);
      const [alt, setAlt] = useState(false);
      const logo = spec && spec.kind === 'brand' && spec.logo && !failed && !brokenLogos.has(spec.logo) ? spec.logo : null;
      const markBroken = () => { brokenLogos.add(logo); setFailed(true); };
      if (logo && logo.startsWith('si:')) {
        const url = SIMPLE_ICONS + logo.slice(3) + '.svg';
        return (
          <span aria-hidden="true" className="inline-flex items-center justify-center rounded-[9px] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)]" style={{ ...box, background: spec.bg }}>
            <img src={url} alt="" crossOrigin="anonymous" onError={markBroken} className="hidden" />
            <span style={{ width: size * 0.62, height: size * 0.62, background: spec.fg,
              WebkitMask: `url(${url}) center / contain no-repeat`, mask: `url(${url}) center / contain no-repeat` }}></span>
          </span>
        );
      }
      if (logo && logo.startsWith('web:')) {
        return (
          <span aria-hidden="true" className="inline-flex items-center justify-center rounded-[9px] bg-white overflow-hidden shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]" style={box}>
            <img src={alt ? `https://icons.duckduckgo.com/ip3/${encodeURIComponent(logo.slice(4))}.ico` : siteIcon(logo.slice(4))} alt=""
              onError={() => alt ? markBroken() : setAlt(true)}
              onLoad={(e) => { if (e.currentTarget.naturalWidth <= 16) { if (alt) markBroken(); else setAlt(true); } }}
              style={{ width: size * 0.72, height: size * 0.72, objectFit: 'contain' }} />
          </span>
        );
      }
      if (spec && spec.kind === 'brand') {
        const len = spec.text.length;
        return (
          <span aria-hidden="true" className="inline-flex items-center justify-center rounded-[9px] font-bold tracking-tight leading-none shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)] select-none"
            style={{ ...box, background: spec.bg, color: spec.fg, fontSize: len >= 3 ? size * 0.3 : len === 2 ? size * 0.38 : size * 0.48 }}>
            {spec.text || <i className="fa-brands fa-apple"></i>}
          </span>
        );
      }
      return (
        <span aria-hidden="true" className="inline-flex items-center justify-center rounded-[9px]" style={{ ...box, background: `${tint}22`, color: tint }}>
          <i className={`fa-solid ${(spec && spec.icon) || 'fa-tag'}`} style={{ fontSize: size * 0.44 }}></i>
        </span>
      );
    }

    // A question-mark link that unfolds an explanation instead of printing it everywhere.
    function Hint({ text, label }) {
      const [open, setOpen] = useState(false);
      return (
        <div className="text-small">
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
            className="inline-flex items-center gap-1.5 text-tertiary hover:text-secondary">
            <i className="fa-regular fa-circle-question"></i><span>{label}</span>
          </button>
          {open && <p className="mt-1.5 leading-relaxed text-secondary">{text}</p>}
        </div>
      );
    }

    function Segmented({ options, value, onChange, size = 'md', full = false }) {
      return (
        <div className={`${full ? 'grid' : 'inline-grid'} gap-0.5 bg-subtle p-0.5 rounded-lg`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
          {options.map(([id, label, sub]) => (
            <button key={id} type="button" onClick={() => onChange(id)} aria-pressed={value === id}
              className={`rounded-md font-medium transition ${size === 'sm' ? 'px-2.5 py-1 text-small' : 'px-3 py-1.5 text-small'} ${value === id ? 'bg-surface text-primary shadow-sm' : 'text-secondary hover:text-primary'}`}>
              <span className="block truncate">{label}</span>
              {sub != null && <span className="block text-small font-normal opacity-70 font-mono">{sub}</span>}
            </button>
          ))}
        </div>
      );
    }

    function MoneyInput({ value, onChange, className = '', inputClass = 'text-primary font-medium', hideZero = true, ...rest }) {
      return (
        <div className={`money-input flex items-center bg-subtle border border-subtle rounded px-2 py-1 focus-within:border-strong ${className}`}>
          <input
            type="number" inputMode="decimal" placeholder="0"
            value={hideZero && value === 0 ? "" : value}
            onChange={(e) => onChange(e.target.value)}
            className={`w-full min-w-0 bg-transparent text-end font-mono text-small outline-none ${inputClass}`}
            {...rest}
          />
          <span className="text-small font-mono text-tertiary ms-1">€</span>
        </div>
      );
    }

    // An account balance shown as a figure; tap to type. Only digits, a decimal mark and a leading minus get in.
    function BalanceInput({ value, onChange, fmt, className = '', ...rest }) {
      const [draft, setDraft] = useState(null);
      const ref = useRef(null), justFocused = useRef(false);
      // Select the figure right after it turns editable, before the next key arrives.
      React.useLayoutEffect(() => { if (justFocused.current && ref.current) { justFocused.current = false; ref.current.select(); } }, [draft]);
      const toNum = (v) => { const n = parseFloat(v.replace(',', '.')); return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
      return (
        <input ref={ref} inputMode="decimal" {...rest}
          value={draft ?? fmt(value || 0)}
          onFocus={() => { justFocused.current = true; setDraft(value ? String(value).replace('.', fmt(1.5).includes(',') ? ',' : '.') : ''); }}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onChange={(e) => { const v = cleanAmount(e.target.value, true); setDraft(v); onChange(toNum(v)); }}
          className={`acct-balance bg-transparent outline-none text-end font-mono tabular-nums rounded-lg px-2 py-1 transition focus:bg-subtle ${className}`} />
      );
    }

    function ProgressBar({ value, total, className }) {
      const pct = total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0;
      return (
        <div className="h-1.5 rounded-full bg-subtle overflow-hidden mt-2">
          <div className={`h-full rounded-full ${className}`} style={{ width: `${pct}%` }}></div>
        </div>
      );
    }

