    // Tidy up items: shops and loose names merge into one item per kind of thing bought
    // ("Groceries", "Clothes" …). Each entry keeps its shop as the payee, so no detail is lost.
    // Nothing changes until "Merge" is pressed, and one Undo takes it all back.
    function TidySheet({ onClose }) {
      const { t, data, mutateWithUndo, groupName } = useContext(AppContext);
      const targetName = (key) => {
        const want = t('tidy_' + key);
        return data.categories.expenses.find(c => c.toLowerCase() === want.toLowerCase()) || want;
      };
      const keys = TIDY_TARGETS.map(x => x.key).concat('gadgets');
      const groupOf = (key) => key === 'gadgets' ? 'personal' : TIDY_TARGETS.find(x => x.key === key).group;
      // Items that can be tidied: day-to-day and one-time items, not bills, not money moves, not a target already.
      const targetNames = new Set(keys.map(k => targetName(k).toLowerCase()));
      const candidates = useMemo(() => data.categories.expenses.filter(c => {
        const m = data.meta.expenses[c] || {}, g = data.groups.find(x => x.id === m.bracket);
        return !m.move && g && g.kind !== 'fixed' && !targetNames.has(c.toLowerCase());
      }), [data]);
      const [pick, setPick] = useState(() => Object.fromEntries(candidates.map(c => [c, (tidyTargetFor(c) || {}).key || ''])));
      const [showKeep, setShowKeep] = useState(false);
      const stats = useMemo(() => Object.fromEntries(candidates.map(c => {
        const list = data.tx.filter(x => x.type === 'expenses' && x.cat === c);
        return [c, { n: list.length, sum: list.reduce((a, x) => a + x.amount, 0) }];
      })), [candidates, data.tx]);
      const fmt0 = (v) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v || 0);
      const chosen = candidates.filter(c => pick[c]);
      const kept = candidates.filter(c => !pick[c]);
      const groupLabel = (gid) => { const g = data.groups.find(x => x.id === gid); return g ? groupName(g) : t('groups.' + gid) + ' · ' + t('tdyNewGroup'); };
      const apply = () => {
        if (!chosen.length) return;
        mutateWithUndo(d => {
          const newGroup = (gid) => gid === 'personal' ? { id: 'personal', kind: 'variable', color: 'brown', name: null }
            : gid === 'family' ? { id: 'family', kind: 'oneoff', color: 'orange', name: null }
            : { id: gid, kind: 'variable', color: 'gray', name: null };
          chosen.forEach(c => {
            const key = pick[c];
            const want = groupOf(key);
            // Personal and Family are made when missing; the others use the household's own group of that kind.
            const gid = want === 'personal' || want === 'family' ? want : resolveGroup(d.groups, want).id;
            tidyMerge(d, 'expenses', c, targetName(key), gid, newGroup);
          });
          d.tidied = true;
        }, t('tdyDone', { n: chosen.length }));
        onClose();
      };
      const row = (c) => (
        <div key={c} className="flex items-center gap-2 py-1.5">
          <div className="flex-1 min-w-0">
            <div className="text-body text-primary truncate">{c}</div>
            <div className="text-small text-tertiary">{stats[c].n === 1 ? t('tdyEntry1') : t('tdyEntries', { n: stats[c].n })} · {fmt0(stats[c].sum)}</div>
          </div>
          <select data-free value={pick[c]} onChange={(e) => setPick(p => ({ ...p, [c]: e.target.value }))}
            className="max-w-[48%] bg-subtle border border-subtle rounded-lg px-2 py-1 text-small text-primary">
            <option value="">{t('tdyKeep')}</option>
            {keys.map(k => <option key={k} value={k}>→ {targetName(k)}</option>)}
          </select>
        </div>
      );
      const byTarget = keys.map(k => ({ k, items: chosen.filter(c => pick[c] === k) })).filter(x => x.items.length)
        .sort((a, b) => b.items.reduce((s2, c) => s2 + stats[c].sum, 0) - a.items.reduce((s2, c) => s2 + stats[c].sum, 0));
      return (
        <Modal title={<><i className="fa-solid fa-broom text-accent"></i>{t('tdyTitle')}</>} onClose={onClose} size="max-w-lg">
          <p className="text-body text-secondary leading-snug">{t('tdyIntro')}</p>
          {byTarget.map(({ k, items }) => (
            <section key={k} className="rounded-xl border border-subtle p-3">
              <div className="flex items-baseline justify-between gap-2 border-b border-subtle pb-1.5 mb-1">
                <span className="text-body font-semibold text-primary">{targetName(k)}</span>
                <span className="text-small text-tertiary truncate">{groupLabel(groupOf(k))}</span>
              </div>
              {items.map(row)}
            </section>
          ))}
          {kept.length > 0 && (
            <section className="rounded-xl border border-dashed border-strong/60 p-3">
              <button onClick={() => setShowKeep(v => !v)} aria-expanded={showKeep} className="w-full flex items-center justify-between text-small text-secondary hover:text-primary">
                <span>{t('tdyKeptN', { n: kept.length })}</span>
                <i className={`fa-solid fa-chevron-down text-small transition-transform ${showKeep ? '' : '-rotate-90'}`}></i>
              </button>
              {showKeep && <div className="mt-1">{kept.map(row)}</div>}
            </section>
          )}
          {!candidates.length && <p className="text-body text-secondary">{t('tdyNothing')}</p>}
          <p className="text-small text-tertiary leading-snug">{t('tdyNote')}</p>
          <button onClick={apply} disabled={!chosen.length}
            className="w-full py-2.5 rounded-xl bg-primary text-surface text-body font-semibold disabled:opacity-40">{t('tdyApply', { n: chosen.length })}</button>
        </Modal>
      );
    }
