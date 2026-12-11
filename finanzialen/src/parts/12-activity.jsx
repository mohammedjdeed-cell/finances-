    // Activity: entries list and history.
    // Shared state and actions come from MainApp through AppContext (see 08-app.jsx).
    function ActivityScreen() {
      const {
        t, activityTab, setActivityTab, renderEntries, renderHistory, renderSummary,
      } = useContext(AppContext);

      return (
        <div className="space-y-4 max-w-3xl">
          <Segmented full options={[['entries', t('actEntries')], ['history', t('actHistory')], ['summary', t('actSummary')]]} value={activityTab} onChange={setActivityTab} />
          {activityTab === 'entries' && renderEntries(true)}
          {activityTab === 'history' && renderHistory(true)}
          {activityTab === 'summary' && renderSummary(true)}
        </div>
      );
    }

