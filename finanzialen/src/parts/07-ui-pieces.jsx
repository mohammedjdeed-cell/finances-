    // One look for every option you pick in a form: a soft tile, outlined in accent when chosen.
    const optionCls = (on) => `border transition active:scale-95 ${on ? 'border-accent bg-accent/10 text-primary font-semibold' : 'border-transparent bg-subtle/60 text-secondary hover:bg-subtle hover:text-primary'}`;

    // Account kinds, in the order the Accounts tab lists them.
    const ACCOUNT_KINDS = [['main', 'accountMain'], ['gateway', 'accountGateway'], ['cash', 'accountCash'], ['savings', 'accountSavings']];
    const ACCOUNT_ICON = { main: 'fa-building-columns', gateway: 'fa-arrow-right-arrow-left', cash: 'fa-wallet', savings: 'fa-piggy-bank' };
    const ACCOUNT_TINT = { main: COLOR.accent, gateway: '#8b5cf6', cash: '#16a34a', savings: '#d97706' };

    // Accounts as an even grid of tiles with their bank logos, ordered like the Accounts tab.
    function AccountGrid({ accounts, value, onPick, noneLabel, disabledId }) {
      const order = ACCOUNT_KINDS.map(k => k[0]);
      const list = [...accounts].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
      const tile = (on) => `flex items-center gap-2 min-w-0 ps-1.5 pe-2.5 py-1.5 rounded-xl text-small text-start disabled:opacity-30 ${optionCls(on)}`;
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {noneLabel && (
            <button type="button" onClick={() => onPick('')} className={tile(!value)}>
              <span className="w-6 h-6 shrink-0 rounded-[9px] bg-subtle flex items-center justify-center text-tertiary"><i className="fa-solid fa-ban text-micro"></i></span>
              <span className="truncate">{noneLabel}</span>
            </button>
          )}
          {list.map(a => (
            <button key={a.id} type="button" onClick={() => onPick(a.id)} disabled={a.id === disabledId} className={tile(value === a.id)} title={a.name} aria-label={a.name}>
              <ItemIcon size={24} spec={autoIcon(a.name) || { kind: 'symbol', icon: ACCOUNT_ICON[a.kind] }} tint={ACCOUNT_TINT[a.kind]} />
              <span className="truncate">{shortAccountName(a.name)}</span>
            </button>
          ))}
        </div>
      );
    }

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

    // A number you set by dragging a slider or typing it. Shows the value live while dragging and saves
    // it a moment after the last move, so a drag doesn't write on every step.
    function GoalSlider({ value, onChange, min = 0, max = 100, step = 1, unit = '', label, lang = 'en', onLive }) {
      const [live, setLive] = useState(value);
      const [draft, setDraft] = useState(null);
      const timer = useRef(null);
      useEffect(() => { setLive(value); }, [value]);
      useEffect(() => () => clearTimeout(timer.current), []);
      const clamp = (n) => Math.min(max, Math.max(min, Math.round(n / step) * step));
      const set = (n) => {
        const v = clamp(n);
        setLive(v); onLive && onLive(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => onChange(v), 250);
      };
      const shown = (n) => String(Math.round(n * 100) / 100).replace('.', lang === 'en' ? '.' : ',');
      const pct = max > min ? (live - min) / (max - min) * 100 : 0;
      return (
        <div className="flex items-center gap-3">
          <input type="range" min={min} max={max} step={step} value={live} aria-label={label}
            onChange={(e) => set(parseFloat(e.target.value))}
            className="goal-slider flex-1 min-w-0" style={{ '--fill': `${pct}%` }} />
          <label className="flex items-center gap-1 shrink-0 rounded-lg bg-surface border border-subtle px-2 py-1 focus-within:border-strong">
            <input type="text" inputMode="decimal" aria-label={label} value={draft ?? shown(live)}
              onFocus={(e) => { setDraft(shown(live)); requestAnimationFrame(() => e.target.select()); }}
              onChange={(e) => { setDraft(e.target.value); const n = parseFloat(e.target.value.replace(',', '.')); if (isFinite(n)) set(n); }}
              onBlur={() => setDraft(null)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className="w-10 bg-transparent text-end font-mono text-small text-primary outline-none" />
            {unit && <span className="text-small text-tertiary">{unit}</span>}
          </label>
        </div>
      );
    }

    // `fit`: each option as wide as its label, so a long label isn't cut off next to short ones on a phone.
    function Segmented({ options, value, onChange, size = 'md', full = false, fit = false }) {
      return (
        <div className={`${full ? 'grid' : 'inline-grid'} gap-0.5 bg-subtle p-0.5 rounded-lg`} style={{ gridTemplateColumns: `repeat(${options.length}, ${fit ? 'auto' : 'minmax(0, 1fr)'})` }}>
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

    // An account name: next to its bank logo only the owner part shows ("Revolut Joint" -> "Joint"); tap to edit the full name.
    function AccountNameInput({ value, onChange, className = '', ...rest }) {
      const [editing, setEditing] = useState(false);
      return (
        <input {...rest} value={editing ? value : shortAccountName(value)} title={value}
          onFocus={() => setEditing(true)} onBlur={() => setEditing(false)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onChange={(e) => onChange(e.target.value)} className={className} />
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


    // ---- A row you can swipe (like mail apps) and long-press for a quick menu ----
    // The row stays see-through (keeps its parent's tint and highlight) except while an action strip is behind it.
    // right: action revealed when dragging towards the end side (→ in LTR); left: towards the start side.
    // Each action: { icon, label, color, run }. onLong: called after holding the row still for ~0.45 s.
    function SwipeRow({ right, left, onLong, className = '', children }) {
      const wrap = useRef(null), body = useRef(null), st = useRef(null), timer = useRef(null), ate = useRef(false);
      const [dir, setDir] = useState(0);
      const rtl = () => document.documentElement.dir === 'rtl';
      const clearTimer = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } };
      const setX = (x, anim) => {
        const el = body.current; if (!el) return;
        el.style.transition = anim ? 'transform .22s cubic-bezier(.2,.8,.2,1)' : 'none';
        el.style.transform = x ? `translateX(${x}px)` : '';
      };
      const start = (e) => {
        if (e.touches.length !== 1 || e.target.closest('input, textarea, select')) { st.current = null; return; }
        ate.current = false;
        st.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, mode: null, armed: false };
        if (onLong) {
          clearTimer();
          timer.current = setTimeout(() => {
            const s = st.current;
            if (!s || s.mode) return;
            s.mode = 'long'; ate.current = true; setTimeout(() => { ate.current = false; }, 500);
            haptic('long');
            if (body.current) { body.current.style.transition = 'transform .15s'; body.current.style.transform = 'scale(.97)'; setTimeout(() => setX(0, true), 160); }
            onLong();
          }, 450);
        }
      };
      const move = (e) => {
        const s = st.current; if (!s) return;
        const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
        if (!s.mode) {
          if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
          clearTimer();
          if (Math.abs(dy) >= Math.abs(dx)) { st.current = null; return; }
          s.mode = 'swipe';
        }
        if (s.mode !== 'swipe') return;
        // In Arabic the row's "end" side is on the left.
        const logical = rtl() ? -dx : dx;
        const act = logical > 0 ? right : left;
        if (!act) { setDir(0); setX(dx * 0.15); return; }
        const w = wrap.current ? wrap.current.offsetWidth : 320;
        const capped = Math.max(-w * 0.85, Math.min(w * 0.85, dx));
        s.dx = capped;
        setDir(logical > 0 ? 1 : -1);
        setX(capped);
        const armed = Math.abs(capped) > Math.min(110, w * 0.3);
        if (armed !== s.armed) { s.armed = armed; haptic('soft'); }
      };
      const end = (e) => {
        clearTimer();
        const s = st.current; st.current = null;
        // After a long press or a swipe the finger lifts over whatever just opened (the menu's backdrop):
        // cancel the tap the browser would send, or it closes the menu straight away.
        if (s && s.mode && e && e.cancelable) e.preventDefault();
        if (!s || s.mode !== 'swipe') return;
        ate.current = true; setTimeout(() => { ate.current = false; }, 400);
        const logical = rtl() ? -s.dx : s.dx;
        const act = logical > 0 ? right : left;
        if (s.armed && act) {
          const w = wrap.current ? wrap.current.offsetWidth : 320;
          if (act.away) { setX(s.dx > 0 ? w : -w, true); setTimeout(() => { act.run(); }, 200); }
          else { setX(0, true); act.run(); }
          haptic(act.haptic || 'tick');
        } else setX(0, true);
        // Once the row has slid back, drop the action strip so the row is see-through again.
        setTimeout(() => setDir(0), 240);
      };
      const act = dir > 0 ? right : dir < 0 ? left : null;
      return (
        <div ref={wrap} data-noswipe className={`relative overflow-hidden ${className}`}
          onContextMenu={onLong ? (e) => { e.preventDefault(); if (!ate.current) onLong(); } : undefined}>
          {act && (
            <div className={`absolute inset-0 flex items-center px-5 text-white text-body font-semibold ${dir > 0 ? 'justify-start' : 'justify-end'}`} style={{ background: act.color }}>
              <span className="flex items-center gap-2"><i className={`fa-solid ${act.icon}`}></i>{act.label}</span>
            </div>
          )}
          <div ref={body} className={`relative ${act ? 'bg-surface' : ''}`} style={{ touchAction: 'pan-y' }}
            onTouchStart={start} onTouchMove={move} onTouchEnd={end} onTouchCancel={end}
            onClickCapture={(e) => { if (ate.current) { e.stopPropagation(); e.preventDefault(); ate.current = false; } }}>
            {children}
          </div>
        </div>
      );
    }

    // Marks money that is only planned, not paid yet, so it never reads like a real entry.
    function PlannedTag({ label }) {
      return <span className="planned-tag"><i className="fa-solid fa-flag"></i>{label}</span>;
    }
    // Month chips for planned spending: `count` months from `from` ('YYYY-MM'); the year shows when it isn't this year.
    function MonthChips({ value, from, count = 7, onPick, lang }) {
      const thisYear = String(new Date().getFullYear());
      return (
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none">
          {Array.from({ length: count }, (_, i) => ymAdd(from, i)).map(ym => {
            const dt = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1);
            return (
              <button key={ym} type="button" onClick={() => onPick(ym)} className={`shrink-0 px-2.5 py-1 rounded-full text-small ${optionCls(value === ym)}`}>
                {dt.toLocaleDateString(LOC_OF[lang] || 'de-DE', { month: 'short', ...(ym.slice(0, 4) !== thisYear ? { year: 'numeric' } : {}) })}
              </button>
            );
          })}
        </div>
      );
    }

    // A quick-actions sheet (opened by a long press). actions: [{ icon, label, run, danger }]
    function ActionSheet({ title, icon, actions, onClose }) {
      return (
        <Modal title={<span className="flex items-center gap-2.5 min-w-0">{icon}<span className="truncate">{title}</span></span>} onClose={onClose}>
          <div className="space-y-1">
            {actions.filter(Boolean).map((a, i) => (
              <button key={i} onClick={() => { onClose(); haptic(a.danger ? 'warn' : 'soft'); setTimeout(a.run, 0); }}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-title text-start active:scale-[.99] transition ${a.danger ? 'text-expense hover:bg-expense/10' : 'text-primary hover:bg-subtle'}`}>
                <span className={`w-8 h-8 rounded-full flex items-center justify-center ${a.danger ? 'bg-expense/10' : 'bg-subtle'}`}><i className={`fa-solid ${a.icon} text-body`}></i></span>
                {a.label}
              </button>
            ))}
          </div>
        </Modal>
      );
    }

    // The app's own date picker (the browser's one ignored the theme). A month grid in a sheet:
    // today ringed, the picked day filled, days with entries dotted, Today/Yesterday one tap away.
    const LOC_OF = { en: 'en-US', ar: 'ar-SY-u-nu-latn', de: 'de-DE' };
    const isoDay = (dt) => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    const fmtDay = (iso, loc, long = false) => iso ? new Date(iso + 'T12:00').toLocaleDateString(loc, long
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : { weekday: 'short', day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== todayISO().slice(0, 4) ? { year: 'numeric' } : {}) }) : '';

    function DatePickerSheet({ value, onPick, onClose, marks, title }) {
      const { t, lang } = useTranslation();
      const loc = LOC_OF[lang] || 'de-DE';
      const today = todayISO();
      const yest = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return isoDay(d); })();
      const start = value || today;
      const [view, setView] = useState(() => ({ y: +start.slice(0, 4), m: +start.slice(5, 7) - 1 }));
      const step = (n) => setView(v => { const d = new Date(v.y, v.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
      const fw = 1; // Monday first, like the app's month calendar
      const first = new Date(view.y, view.m, 1);
      const lead = (first.getDay() - fw + 7) % 7;
      const count = new Date(view.y, view.m + 1, 0).getDate();
      const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => isoDay(new Date(view.y, view.m, i + 1)))];
      while (cells.length % 7) cells.push(null);
      const wk = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: 'narrow' }).format(new Date(2024, 0, 7 + fw + i)));
      const pick = (iso) => { haptic('soft'); onPick(iso); onClose(); };
      const onMonth = view.y === +today.slice(0, 4) && view.m === +today.slice(5, 7) - 1;
      const chev = lang === 'ar' ? ['fa-chevron-right', 'fa-chevron-left'] : ['fa-chevron-left', 'fa-chevron-right'];
      // Rendered into <body>: inside a card with a transform, a fixed sheet would be clipped to that card.
      return ReactDOM.createPortal(
        <Modal title={<span className="flex items-center gap-2"><i className="fa-regular fa-calendar text-accent"></i>{title || t('dateLabel')}</span>} onClose={onClose} size="sm:max-w-[22rem]" layer="z-[90]">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => step(-1)} aria-label={t('prevMonth')} className="w-9 h-9 rounded-full text-secondary hover:bg-subtle hover:text-primary"><i className={`fa-solid ${chev[0]} text-small`}></i></button>
            <div className="flex-1 text-center text-title font-semibold text-primary">{first.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}</div>
            <button type="button" onClick={() => step(1)} aria-label={t('nextMonth')} className="w-9 h-9 rounded-full text-secondary hover:bg-subtle hover:text-primary"><i className={`fa-solid ${chev[1]} text-small`}></i></button>
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center" role="grid">
            {wk.map((w, i) => <div key={'w' + i} className="text-micro font-semibold uppercase text-tertiary py-1">{w}</div>)}
            {cells.map((iso, i) => {
              if (!iso) return <div key={'e' + i}></div>;
              const on = iso === value, isToday = iso === today, has = marks && marks.has(iso);
              return (
                <div key={iso} className="flex justify-center">
                  <button type="button" onClick={() => pick(iso)} aria-pressed={on} aria-label={fmtDay(iso, loc, true)}
                    className={`relative w-10 h-10 rounded-full text-body tabular-nums transition active:scale-90 ${on ? 'bg-accent text-white font-semibold' : isToday ? 'ring-1 ring-inset ring-accent text-accent font-semibold hover:bg-accent/10' : iso > today ? 'text-tertiary hover:bg-subtle' : 'text-primary hover:bg-subtle'}`}>
                    {+iso.slice(8)}
                    {has && <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${on ? 'bg-white' : 'bg-accent'}`}></span>}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-2 pt-1 border-t border-subtle">
            {[[today, t('bkToday')], [yest, t('dpYesterday')]].map(([iso, lbl]) => (
              <button key={iso} type="button" onClick={() => pick(iso)} className={`px-3 py-1.5 rounded-full text-small ${optionCls(value === iso)}`}>{lbl}</button>
            ))}
            {!onMonth && <button type="button" onClick={() => setView({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 })} className="ms-auto text-small text-accent hover:underline">{t('dpThisMonth')}</button>}
          </div>
        </Modal>, document.body);
    }

    // A date field that opens DatePickerSheet. Looks like the app's inputs, works the same in light and dark.
    function DateField({ value, onChange, marks, className = '', label, long = false, invalid = false }) {
      const { t, lang } = useTranslation();
      const [open, setOpen] = useState(false);
      const loc = LOC_OF[lang] || 'de-DE';
      return (
        <>
          <button type="button" onClick={() => setOpen(true)} aria-label={label || t('dateLabel')} aria-haspopup="dialog"
            className={`flex items-center gap-2 min-w-0 text-start bg-subtle border rounded-xl px-3 py-2 text-body text-primary hover:border-accent transition ${invalid ? 'border-expense' : 'border-subtle'} ${className}`}>
            <i className="fa-regular fa-calendar text-small text-tertiary"></i>
            <span className="flex-1 min-w-0 truncate">{value ? fmtDay(value, loc, long) : '–'}</span>
          </button>
          {open && <DatePickerSheet value={value} marks={marks} title={label} onPick={onChange} onClose={() => setOpen(false)} />}
        </>
      );
    }
