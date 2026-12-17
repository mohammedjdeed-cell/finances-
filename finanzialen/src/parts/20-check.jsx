    // Check list: what the notes cleanup changed (with Undo), and entries from shops that sell many
    // kinds of things (Amazon, DM, Action …), so each one can sit on the item it really is.
    function CheckSheet({ onClose }) {
      const { t, data, fmtCents, lang, groupName, getMeta, moveEntry, confirmEntries, undoNotes, dismiss, dismissed, iconFor, tintFor } = useContext(AppContext);
      const loc = lang === 'en' ? 'en-US' : lang === 'ar' ? 'ar-SY-u-nu-latn' : 'de-DE';
      const since = useMemo(() => { const d = new Date(); d.setMonth(d.getMonth() - 6); return d.toISOString().slice(0, 10); }, []);
      const list = useMemo(() => mixedShopEntries(data.tx, since, (c) => !!getMeta('expenses', c).move), [data, since]);
      const byShop = useMemo(() => {
        const m = new Map();
        list.forEach(x => { const k = x.payee.trim(); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
        return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
      }, [list]);
      const nu = data.notesUndo;
      const showNotes = nu && !dismissed.notesDone;
      // Things bought: day-to-day and one-time items (bills aren't bought at a shop like these).
      const groups = data.groups.filter(g => g.kind !== 'fixed').map(g => ({ g, items: data.categories.expenses.filter(c => getMeta('expenses', c).bracket === g.id && !getMeta('expenses', c).move) })).filter(x => x.items.length);
      const listed = new Set(groups.flatMap(x => x.items));
      return (
        <Modal title={<><i className="fa-solid fa-list-check text-accent"></i>{t('chkTitle')}</>} onClose={onClose} size="max-w-lg">
          <div className="space-y-4">
            {showNotes && (
              <section className="rounded-2xl bg-subtle/60 p-3 space-y-2">
                <div className="text-body font-semibold text-primary"><i className="fa-regular fa-note-sticky text-accent me-2"></i>{t('chkNotesTitle', { n: nu.n })}</div>
                <p className="text-small text-secondary leading-snug">{t('chkNotesText')}</p>
                <div className="flex gap-2">
                  <button onClick={() => dismiss('notesDone')} className="flex-1 py-1.5 rounded-lg bg-accent text-white text-small font-semibold">{t('chkNotesKeep')}</button>
                  <button onClick={() => { undoNotes(); dismiss('notesDone'); }} className="px-3 py-1.5 rounded-lg bg-subtle text-secondary text-small">{t('chkNotesUndo')}</button>
                </div>
              </section>
            )}
            <section className="space-y-2">
              <div className="text-small font-semibold uppercase tracking-wide text-tertiary">{t('chkEntriesTitle')}</div>
              <p className="text-small text-secondary leading-snug">{t('chkEntriesText')}</p>
              {!list.length && <p className="text-body text-secondary py-3 text-center"><i className="fa-solid fa-circle-check text-income me-1.5"></i>{t('chkNone')}</p>}
              {byShop.map(([shop, rows]) => (
                <div key={shop} className="rounded-2xl border border-subtle p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-body font-semibold text-primary truncate">{shop} <span className="text-small text-tertiary font-normal">· {rows.length}</span></span>
                    <button onClick={() => confirmEntries(rows.map(x => x.id))} className="shrink-0 text-small text-accent font-medium">{t('chkAllRight')}</button>
                  </div>
                  {rows.map(x => (
                    <div key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1 items-center rounded-xl bg-subtle/50 px-2 py-1.5">
                      <span className="min-w-0 text-small text-primary truncate">{x.note || <span className="text-tertiary italic">{t('chkNoNote')}</span>}</span>
                      <span className="font-mono text-small text-primary">{fmtCents(x.amount)}</span>
                      <span className="min-w-0 flex items-center gap-1.5">
                        <ItemIcon spec={iconFor('expenses', x.cat)} tint={tintFor('expenses', x.cat)} size={20} />
                        <select value={x.cat} onChange={(e) => moveEntry(x.id, e.target.value)} aria-label={t('chkMoveTo')}
                          className="min-w-0 flex-1 bg-surface border border-subtle rounded px-1.5 py-1 text-small text-primary">
                          {!listed.has(x.cat) && <option value={x.cat}>{x.cat}</option>}
                          {groups.map(({ g, items }) => (
                            <optgroup key={g.id} label={groupName(g)}>{items.map(c => <option key={c} value={c}>{c}</option>)}</optgroup>
                          ))}
                        </select>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-micro text-tertiary">{new Date(x.date + 'T12:00').toLocaleDateString(loc, { day: 'numeric', month: 'short' })}</span>
                        <button onClick={() => confirmEntries([x.id])} aria-label={t('chkRight')} title={t('chkRight')} className="w-7 h-7 rounded-full border border-strong text-secondary hover:text-income hover:border-income"><i className="fa-solid fa-check text-small"></i></button>
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </section>
          </div>
        </Modal>
      );
    }
