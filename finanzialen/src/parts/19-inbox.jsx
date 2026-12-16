
    // Inbox: bank lines from an import that still need an item. Pick one and ✓ books it (and the app
    // remembers the shop for next time); ✕ drops a line that isn't household money.
    function InboxSheet({ onClose }) {
      const { t, data, fmtCents, lang, groupName, inboxSuggest, bookInbox, dropInbox, getMeta } = useContext(AppContext);
      const loc = LOC_OF[lang] || 'de-DE';
      const lines = (data.inbox || []).slice().sort((a, b) => a.date < b.date ? 1 : -1);
      const [pick, setPick] = useState({});
      const options = (type) => data.groups.map(g => ({ g, items: data.categories[type].filter(c => getMeta(type, c).bracket === g.id) })).filter(x => x.items.length);
      const incomeItems = data.categories.incomes;
      useEffect(() => { if (!lines.length) onClose(); }, [lines.length]);
      return (
        <Modal title={<><i className="fa-solid fa-inbox text-accent"></i>{t('inboxTitle', { n: lines.length })}</>} onClose={onClose} size="max-w-lg">
          <p className="text-small text-secondary leading-snug">{t('inboxIntro')}</p>
          <div className="space-y-2">
            {lines.map(x => {
              const type = x.amount > 0 ? 'incomes' : 'expenses';
              const value = pick[x.id] ?? inboxSuggest(x) ?? '';
              return (
                <div key={x.id} className="rounded-xl border border-subtle p-2.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-body text-primary truncate">{payeeFromDesc(x.desc) || x.desc}</div>
                      <div className="text-small text-tertiary truncate">{fmtDay(x.date, loc)} · {x.desc}</div>
                    </div>
                    <span className={`font-mono text-body shrink-0 ${x.amount > 0 ? 'text-income' : 'text-primary'}`}>{x.amount > 0 ? '+ ' : ''}{fmtCents(Math.abs(x.amount))}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select data-free value={value.startsWith('item:') ? value : ''} onChange={(e) => setPick(p => ({ ...p, [x.id]: e.target.value }))}
                      className="flex-1 min-w-0 bg-subtle border border-subtle rounded-lg px-2 py-1.5 text-small text-primary">
                      <option value="">{t('inboxPick')}</option>
                      {type === 'incomes'
                        ? incomeItems.map(c => <option key={c} value={'item:' + c}>{c}</option>)
                        : options('expenses').map(({ g, items }) => (
                          <optgroup key={g.id} label={groupName(g)}>{items.map(c => <option key={c} value={'item:' + c}>{c}</option>)}</optgroup>
                        ))}
                    </select>
                    <button onClick={() => bookInbox(x.id, value)} disabled={!value.startsWith('item:')} aria-label={t('inboxBook')} title={t('inboxBook')}
                      className="w-9 h-9 rounded-lg bg-primary text-surface disabled:opacity-30 shrink-0"><i className="fa-solid fa-check text-small"></i></button>
                    <button onClick={() => dropInbox(x.id)} aria-label={t('inboxDrop')} title={t('inboxDrop')}
                      className="w-9 h-9 rounded-lg bg-subtle text-secondary hover:text-expense shrink-0"><i className="fa-solid fa-xmark text-small"></i></button>
                  </div>
                </div>
              );
            })}
          </div>
        </Modal>
      );
    }

    // Payee rules the app learned: bank text → item. Delete one to stop the suggestion.
    function RulesSheet({ onClose }) {
      const { t, data, mutate } = useContext(AppContext);
      const [q, setQ] = useState('');
      const rules = Object.entries(data.rules || {}).filter(([k, r]) => r && r.cat && (!q || (k + ' ' + r.cat).toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => a[1].cat.localeCompare(b[1].cat) || a[0].localeCompare(b[0]));
      const total = Object.keys(data.rules || {}).length;
      return (
        <Modal title={<><i className="fa-solid fa-wand-magic-sparkles text-accent"></i>{t('rulesTitle', { n: total })}</>} onClose={onClose} size="max-w-lg">
          <p className="text-small text-secondary leading-snug">{t('rulesIntro')}</p>
          {total > 8 && <input data-free type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('rulesSearch')}
            className="w-full bg-subtle border border-subtle rounded-lg px-2.5 py-2 text-body text-primary outline-none" />}
          <div className="divide-y divide-subtle">
            {rules.map(([k, r]) => (
              <div key={k} className="flex items-center gap-2 py-1.5">
                <div className="min-w-0 flex-1">
                  <div className="text-body text-primary truncate">{r.cat}</div>
                  <div className="text-small text-tertiary truncate">„{k}“ · {t(r.type === 'incomes' ? 'heroIn' : 'heroOut')}</div>
                </div>
                <button onClick={() => mutate(d => { delete d.rules[k]; })} aria-label={t('rulesDelete')} title={t('rulesDelete')}
                  className="w-8 h-8 rounded-lg text-tertiary hover:text-expense hover:bg-subtle shrink-0"><i className="fa-solid fa-trash-can text-small"></i></button>
              </div>
            ))}
            {!rules.length && <p className="py-2 text-small text-tertiary">{t('rulesNone')}</p>}
          </div>
        </Modal>
      );
    }

    // After an import: the statement's last balance against what the app shows for that account.
    function BalCheckSheet() {
      const { t, data, fmtCents, lang, balCheck, setBalCheck, applyBalCheck, liveBalOf } = useContext(AppContext);
      // Which account the statement is from: the import's guess, or the first one, and the user can change it.
      const [acctId, setAcctId] = useState(balCheck.acctId || (data.accounts.find(x => x.kind !== 'savings') || data.accounts[0] || {}).id);
      const a = data.accounts.find(x => x.id === acctId);
      if (!a) return null;
      const app = liveBalOf(a.id), diff = round2(balCheck.amount - app);
      const loc = LOC_OF[lang] || 'de-DE';
      const close = () => setBalCheck(null);
      return (
        <Modal title={<><i className="fa-solid fa-scale-balanced text-accent"></i>{t('balCheckTitle', { name: a.name })}</>} onClose={close}>
          <label className="block text-small text-secondary">{t('balCheckAcct')}
            <select data-free value={acctId} onChange={(e) => setAcctId(e.target.value)} className="mt-1 w-full bg-subtle border border-subtle rounded-lg px-2 py-1.5 text-body text-primary">
              {data.accounts.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
          <div className="rounded-xl bg-subtle/60 px-3.5 py-3 space-y-1.5 text-small">
            <div className="flex justify-between gap-3"><span className="text-secondary">{t('balCheckBank', { date: fmtDay(balCheck.date, loc) })}</span><span className="font-mono text-primary">{fmtCents(balCheck.amount)}</span></div>
            <div className="flex justify-between gap-3"><span className="text-secondary">{t('balCheckApp')}</span><span className="font-mono text-primary">{fmtCents(app)}</span></div>
            <div className="flex justify-between gap-3 border-t border-subtle pt-1.5 font-semibold"><span className="text-primary">{t('balCheckDiff')}</span>
              <span className={`font-mono ${Math.abs(diff) < 0.01 ? 'text-income' : 'text-warning-ink'}`}>{Math.abs(diff) < 0.01 ? '✓' : (diff > 0 ? '+ ' : '− ') + fmtCents(Math.abs(diff))}</span></div>
          </div>
          <p className="text-small text-tertiary leading-snug">{Math.abs(diff) < 0.01 ? t('balCheckSame') : t('balCheckHint')}</p>
          <div className="flex gap-2">
            {Math.abs(diff) >= 0.01 && <button onClick={() => applyBalCheck(acctId)} className="flex-1 py-2.5 rounded-xl bg-primary text-surface text-body font-semibold">{t('balCheckUse')}</button>}
            <button onClick={close} className="flex-1 py-2.5 rounded-xl bg-subtle text-primary text-body">{Math.abs(diff) < 0.01 ? t('balCheckOk') : t('balCheckKeep')}</button>
          </div>
        </Modal>
      );
    }
