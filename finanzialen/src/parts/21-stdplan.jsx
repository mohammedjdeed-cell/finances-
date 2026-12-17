    function StdPlanSheet({ onClose }) {
      const { t, data, fmt, getTarget, getNode, getMeta, groupName, mutateWithUndo, nowIdx, lang, monthLabel } = useContext(AppContext);
      const pos = TIMELINE[Math.max(0, nowIdx)];
      const [size, setSize] = useState(2);
      const [level, setLevel] = useState('modest');
      const [scope, setScope] = useState('on');
      const groups = data.groups.filter(g => g.kind === 'variable');
      // What each group really took in the last 3 finished months (receipts booked on its items).
      const avg3 = useMemo(() => Object.fromEntries(groups.map(g => {
        const cats = data.categories.expenses.filter(c => { const m = getMeta('expenses', c); return m.bracket === g.id && !m.move && !m.oneTime; });
        let sum = 0, n = 0;
        for (let k = 1; k <= 3; k++) {
          const p = TIMELINE[nowIdx - k]; if (!p) break;
          sum += cats.reduce((a, c) => a + (getNode('expenses', c, p.yr, p.m).actual || 0), 0); n++;
        }
        return [g.id, n ? Math.round(sum / n) : 0];
      })), [data, nowIdx]);
      const suggest = (g) => stdPlanFor(g.id, level, size) ?? Math.round(getTarget(g.id, pos.yr, pos.m));
      const [edits, setEdits] = useState({});
      const val = (g) => edits[g.id] != null ? edits[g.id] : suggest(g);
      const now = (g) => getTarget(g.id, pos.yr, pos.m);
      const totalNow = groups.reduce((a, g) => a + now(g), 0), totalNew = groups.reduce((a, g) => a + (parseFloat(val(g)) || 0), 0);
      const backup = data.planBackup;
      const apply = () => {
        const i0 = Math.max(0, nowIdx);
        mutateWithUndo(d => {
          d.planBackup = { at: new Date().toISOString(), targets: JSON.parse(JSON.stringify(d.targets || {})) };
          groups.forEach(g => {
            const v = Math.max(0, parseFloat(val(g)) || 0);
            if (!d.targets[g.id]) d.targets[g.id] = {};
            TIMELINE.forEach(({ yr, m }, idx) => {
              if (idx < i0 || (scope === 'one' && idx !== i0)) return;
              if (!d.targets[g.id][yr]) d.targets[g.id][yr] = {};
              d.targets[g.id][yr][m] = v;
            });
          });
        }, t('spApplied'));
        onClose();
      };
      const restore = () => {
        mutateWithUndo(d => { if (d.planBackup) { d.targets = d.planBackup.targets; delete d.planBackup; } }, t('spRestored'));
        onClose();
      };
      const chip = (on, label, fn) => (
        <button type="button" onClick={fn} aria-pressed={on}
          className={`px-2.5 py-1 rounded-full text-small border ${on ? 'border-accent bg-accent/10 text-accent font-medium' : 'border-subtle text-secondary'}`}>{label}</button>
      );
      return (
        <Modal title={<><i className="fa-solid fa-scale-balanced text-accent"></i>{t('spTitle')}</>} onClose={onClose} size="max-w-lg">
          <div className="space-y-4">
            <p className="text-small text-secondary leading-snug">{t('spIntro')}</p>
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-small text-secondary me-1">{t('spSize')}</span>
                {[1, 2, 3, 4, 5].map(n => <React.Fragment key={n}>{chip(size === n, String(n), () => { setSize(n); setEdits({}); })}</React.Fragment>)}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-small text-secondary me-1">{t('spLevel')}</span>
                {chip(level === 'modest', t('spModest'), () => { setLevel('modest'); setEdits({}); })}
                {chip(level === 'average', t('spAverage'), () => { setLevel('average'); setEdits({}); })}
              </div>
            </div>
            <div className="rounded-2xl bg-subtle/60 p-3">
              <div className="grid grid-cols-[1fr_auto_auto_7rem] gap-x-3 gap-y-2 items-center text-small">
                <span className="text-tertiary">{t('spGroup')}</span>
                <span className="text-tertiary text-end">{t('spAvg3')}</span>
                <span className="text-tertiary text-end">{t('spNow')}</span>
                <span className="text-tertiary text-end">{t('spNew')}</span>
                {groups.map(g => (
                  <React.Fragment key={g.id}>
                    <span className="text-primary truncate">{groupName(g)}</span>
                    <span className="font-mono text-secondary text-end">{fmt(avg3[g.id] || 0)}</span>
                    <span className="font-mono text-secondary text-end">{fmt(now(g))}</span>
                    <MoneyInput value={val(g)} hideZero={false} onChange={(v) => setEdits(e => ({ ...e, [g.id]: v }))} className="bg-surface" aria-label={`${groupName(g)} ${t('spNew')}`} />
                  </React.Fragment>
                ))}
                <span className="text-primary font-semibold border-t border-subtle pt-2">{t('spTotal')}</span>
                <span className="border-t border-subtle pt-2"></span>
                <span className="font-mono text-primary text-end border-t border-subtle pt-2">{fmt(totalNow)}</span>
                <span className="font-mono text-primary font-semibold text-end border-t border-subtle pt-2 pe-6">{fmt(totalNew)}</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-small text-secondary me-1">{t('tgtScopeLabel')}</span>
              {chip(scope === 'one', t('tgtOnlyMonth', { month: monthLabel(pos.yr, pos.m) }), () => setScope('one'))}
              {chip(scope === 'on', t('tgtFromMonth'), () => setScope('on'))}
            </div>
            <p className="text-micro text-tertiary leading-snug">{t('spSource')}</p>
            <div className="flex gap-2 flex-wrap">
              <button onClick={apply} className="flex-1 px-4 py-2.5 rounded-xl bg-accent text-white text-body font-semibold">{t('spApply')}</button>
              {backup && <button onClick={restore} className="px-4 py-2.5 rounded-xl bg-subtle text-primary text-body">{t('spRestore')}</button>}
            </div>
          </div>
        </Modal>
      );
    }
