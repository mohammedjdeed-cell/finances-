
    // Bank sync: connect a bank once (its own sign-in, through Enable Banking), say which app account
    // and person each bank account is, then "Sync now" brings the new lines into the import review.
    function BankSheet({ onClose }) {
      const { t, data, lang, whoLabel, bankBusy, bankCall, bankErrorText, startBankLink, setBankAccount, removeBankLink, syncBank, signedIn } = useContext(AppContext);
      const loc = LOC_OF[lang] || 'de-DE';
      const links = data.bank.links;
      const [adding, setAdding] = useState(!links.length);
      const [banks, setBanks] = useState(null);
      const [err, setErr] = useState('');
      const [q, setQ] = useState('');
      useEffect(() => {
        if (!adding || banks || !signedIn) return;
        bankCall('banks', { country: 'DE' }).then(r => setBanks(r.banks || [])).catch(e => { setErr(bankErrorText(e)); setBanks([]); });
      }, [adding, signedIn]);
      const today = todayISO();
      const daysLeft = (iso) => iso ? Math.ceil((new Date(iso) - Date.now()) / 864e5) : null;
      const shown = (banks || []).filter(b => !q.trim() || b.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);
      const anyOn = links.some(l => l.accounts.some(a => a.on));
      return (
        <Modal title={<><i className="fa-solid fa-building-columns text-accent"></i>{t('bankTitle')}</>} onClose={onClose} size="max-w-lg">
          <p className="text-small text-secondary leading-snug">{t('bankIntro')}</p>
          {!signedIn && <p className="text-small text-warning-ink">{t('askNeedSignIn')}</p>}

          {links.map(l => {
            const left = daysLeft(l.validUntil);
            const expired = left != null && left <= 0;
            return (
              <div key={l.session} className="rounded-xl border border-subtle p-3 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-body font-semibold text-primary truncate">{l.bank}</div>
                    <div className={`text-small ${expired ? 'text-expense-ink' : left != null && left <= 14 ? 'text-warning-ink' : 'text-tertiary'}`}>
                      {expired ? t('bankExpired') : l.validUntil ? t('bankValid', { date: fmtDay(l.validUntil.slice(0, 10), loc), n: left }) : ''}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {(expired || (left != null && left <= 14)) && (
                      <button onClick={() => startBankLink({ name: l.bank, country: l.country, days: 180 }, 180)} disabled={!!bankBusy}
                        className="h-8 px-3 rounded-lg bg-primary text-surface text-small font-semibold disabled:opacity-40">{t('bankRenew')}</button>
                    )}
                    <button onClick={() => removeBankLink(l.session)} aria-label={t('bankRemove')} title={t('bankRemove')}
                      className="h-8 w-8 rounded-lg bg-subtle text-secondary"><i className="fa-solid fa-link-slash text-small"></i></button>
                  </div>
                </div>
                {l.accounts.map(a => (
                  <div key={a.uid} className={`rounded-lg bg-subtle/60 p-2.5 space-y-2 ${a.on ? '' : 'opacity-60'}`}>
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={a.on} onChange={(e) => setBankAccount(l.session, a.uid, { on: e.target.checked })} />
                      <span className="flex-1 min-w-0 text-body text-primary truncate">{a.name || l.bank}{a.iban ? ` ${a.iban}` : ''}</span>
                      <span className="text-micro text-tertiary shrink-0">{a.lastSync ? t('bankLast', { date: fmtDay(a.lastSync, loc) }) : t('bankNever')}</span>
                    </label>
                    {a.on && (
                      <div className="grid grid-cols-2 gap-2">
                        <select data-free value={a.appAcct} onChange={(e) => setBankAccount(l.session, a.uid, { appAcct: e.target.value })}
                          aria-label={t('bankAppAcct')} className="min-w-0 bg-surface border border-subtle rounded-lg px-2 py-1.5 text-small text-primary">
                          <option value="">{t('bankAppAcct')}</option>
                          {data.accounts.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                        <select data-free value={a.who} onChange={(e) => setBankAccount(l.session, a.uid, { who: e.target.value })}
                          aria-label={t('importAccount')} className="min-w-0 bg-surface border border-subtle rounded-lg px-2 py-1.5 text-small text-primary">
                          {WHO.map(w => <option key={w} value={w}>{whoLabel(w)}</option>)}
                        </select>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}

          {links.length > 0 && (
            <div className="flex gap-2">
              <button onClick={() => { onClose(); syncBank(); }} disabled={!anyOn || !!bankBusy || !signedIn}
                className="flex-1 h-10 rounded-lg bg-accent text-white text-body font-semibold disabled:opacity-40">
                <i className={`fa-solid ${bankBusy === 'sync' ? 'fa-spinner fa-spin' : 'fa-arrows-rotate'} me-2`}></i>{t('bankSync')}
              </button>
              {!adding && <button onClick={() => setAdding(true)} className="h-10 px-3 rounded-lg bg-subtle text-primary text-small font-semibold">{t('bankAdd')}</button>}
            </div>
          )}

          {adding && signedIn && (
            <div className="space-y-2">
              <div className="text-small font-semibold text-primary">{t('bankPick')}</div>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('bankSearch')}
                className="w-full bg-subtle border border-subtle rounded-lg px-3 py-2 text-body text-primary" />
              {err && <p className="text-small text-expense-ink">{err}</p>}
              {banks == null ? <p className="text-small text-tertiary"><i className="fa-solid fa-spinner fa-spin me-2"></i>{t('bankLoading')}</p> : (
                <div className="max-h-72 overflow-y-auto space-y-1">
                  {shown.map(b => (
                    <button key={b.name} onClick={() => startBankLink(b, 180)} disabled={!!bankBusy}
                      className="w-full flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-subtle text-start disabled:opacity-40">
                      {b.logo ? <img src={b.logo} alt="" className="w-7 h-7 rounded object-contain bg-white shrink-0" /> : <span className="w-7 h-7 rounded bg-subtle shrink-0"></span>}
                      <span className="flex-1 min-w-0 text-body text-primary truncate">{b.name}</span>
                      <i className="fa-solid fa-chevron-right rtl:rotate-180 text-micro text-tertiary"></i>
                    </button>
                  ))}
                  {banks.length > 0 && !shown.length && <p className="text-small text-tertiary px-2">{t('bankNone')}</p>}
                </div>
              )}
              <p className="text-micro text-tertiary leading-snug">{t('bankPrivacy')}</p>
            </div>
          )}
        </Modal>
      );
    }
