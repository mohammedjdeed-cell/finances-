
    // "How": every total opens into the lines that make it. One sheet for a month: start balance,
    // income item by item, spending group by group (with what's left of a limit), open plans,
    // money moves, and the end balance. `focus` opens the section that was tapped.
    function HowSheet({ yr, m, focus = 'all', onClose }) {
      const { t, fmt, fmtBalance, groupName, monthLabel, monthHow } = useContext(AppContext);
      const how = useMemo(() => monthHow(yr, m), [monthHow, yr, m]);
      const [open, setOpen] = useState(() => ({ in: focus === 'in' || focus === 'all', out: focus === 'out' || focus === 'all', savs: focus === 'moves' || focus === 'all', moves: focus === 'moves' || focus === 'all' }));
      const [groupOpen, setGroupOpen] = useState({});
      if (!how) return null;
      const { row } = how;
      const savs = how.moves.filter(x => x.kind === 'savings'), others = how.moves.filter(x => x.kind !== 'savings');
      const tag = (st, x) => st === 'paid' ? t('howPaid') : st === 'in' ? t('howReceived') : (st === 'planned' || st === 'open') ? t('howExpected') : null;
      const chevron = (on) => <i className={`fa-solid fa-chevron-down text-micro text-tertiary transition-transform ${on ? 'rotate-180' : ''}`}></i>;
      const line = (x, key, sign = '') => (
        <div key={key} className="flex items-center justify-between gap-3 text-small py-0.5">
          <span className="min-w-0 truncate text-secondary">
            {x.state === 'limit' ? t('howLimitRest', { target: fmt(x.target) }) : x.label}
            {tag(x.state) && <span className="text-tertiary"> · {tag(x.state)}</span>}
          </span>
          <span className={`font-mono shrink-0 ${x.state === 'limit' ? 'text-tertiary' : 'text-secondary'}`}>{sign}{fmt(Math.abs(x.amount))}</span>
        </div>
      );
      const head = (id, label, amount, sign, cls) => (
        <button type="button" onClick={() => setOpen(o => ({ ...o, [id]: !o[id] }))} aria-expanded={!!open[id]}
          className="w-full flex items-center justify-between gap-3 py-1.5 text-start">
          <span className="text-body font-semibold text-primary flex items-center gap-2">{label}{chevron(open[id])}</span>
          <span className={`text-body font-mono font-semibold ${cls}`}>{sign}{fmt(amount)}</span>
        </button>
      );
      return (
        <Modal title={<><i className="fa-solid fa-list-check text-accent"></i>{t('howTitle', { month: monthLabel(yr, m) })}</>} onClose={onClose} size="max-w-md">
          <div className="space-y-2">
            {row.startBal != null && (
              <div className="flex items-center justify-between gap-3 py-1.5 border-b border-subtle">
                <span className="text-body text-secondary">{t('heroStart')}</span>
                <span className="text-body font-mono text-primary">{fmtBalance(row.startBal)}</span>
              </div>
            )}
            <section className="border-b border-subtle pb-1.5">
              {head('in', t('heroIn'), row.realIn, '+ ', 'text-income')}
              {open.in && (
                <div className="ps-3 border-s-2 border-subtle">
                  {how.income.map((x, i) => line(x, 'i' + i))}
                  {!how.income.length && <p className="text-small text-tertiary py-0.5">{t('groupNothingPlanned')}</p>}
                </div>
              )}
            </section>
            <section className="border-b border-subtle pb-1.5">
              {head('out', t('heroOut'), row.realEx, '− ', 'text-expense')}
              {open.out && (
                <div className="ps-3 border-s-2 border-subtle space-y-0.5">
                  {how.groups.map((x, gi) => {
                    const id = x.g ? x.g.id : '__none';
                    const on = !!groupOpen[id];
                    return (
                      <div key={id}>
                        <button type="button" onClick={() => setGroupOpen(o => ({ ...o, [id]: !o[id] }))} aria-expanded={on}
                          className="w-full flex items-center justify-between gap-3 text-small py-0.5 text-start">
                          <span className="text-primary font-medium flex items-center gap-1.5 min-w-0 truncate">{x.g ? groupName(x.g) : t('howOther')}{chevron(on)}</span>
                          <span className="font-mono text-primary shrink-0">{fmt(x.total)}</span>
                        </button>
                        {on && <div className="ps-3">{x.rows.map((r, i) => line(r, gi + '-' + i))}</div>}
                      </div>
                    );
                  })}
                  {how.plans.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between gap-3 text-small py-0.5">
                        <span className="text-warning-ink font-medium"><i className="fa-solid fa-flag text-micro me-1.5"></i>{t('linePlanned')}</span>
                        <span className="font-mono text-warning-ink">{fmt(how.plans.reduce((a, x) => a + x.amount, 0))}</span>
                      </div>
                      <div className="ps-3">{how.plans.map((r, i) => line({ ...r, state: null }, 'p' + i))}</div>
                    </div>
                  )}
                </div>
              )}
            </section>
            {[['savs', t('lineSavings'), row.savMove, savs], ['moves', t('lineMoves'), row.otherMove, others]].filter(x => x[3].length > 0).map(([id, label, net, list]) => (
              <section key={id} className="border-b border-subtle pb-1.5">
                {head(id, label, Math.abs(net), net < 0 ? '− ' : '+ ', 'text-secondary')}
                {open[id] && (
                  <div className="ps-3 border-s-2 border-subtle">
                    {list.map((x, i) => line({ ...x, label: id === 'savs' ? x.label : `${x.label} · ${t('move_' + x.kind)}` }, id + i, x.amount < 0 ? '− ' : '+ '))}
                  </div>
                )}
              </section>
            ))}
            {row.endProjectedBalance != null && (
              <div className="flex items-center justify-between gap-3 pt-1 font-semibold">
                <span className="text-body text-primary">= {t('kpiCumulative')}</span>
                <span className={`text-body font-mono ${row.endProjectedBalance < 0 ? 'text-expense' : 'text-primary'}`}>{fmtBalance(row.endProjectedBalance)}</span>
              </div>
            )}
            <p className="text-small text-tertiary leading-snug">{how.past ? t('howPastNote') : t('howNote')}</p>
          </div>
        </Modal>
      );
    }
