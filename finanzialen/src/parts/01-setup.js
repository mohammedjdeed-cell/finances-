    const { useState, useEffect, useMemo, useRef, createContext, useContext } = React;

    const firebaseConfig = {
      apiKey: "AIzaSyCvKICFZCwQz5e70HTLDA_eDD4Us8XqNas",
      authDomain: "finances-ed83f.firebaseapp.com",
      projectId: "finances-ed83f",
      storageBucket: "finances-ed83f.firebasestorage.app",
      messagingSenderId: "707569388994",
      appId: "1:707569388994:web:f23232e15d439df1ba5a5b"
    };

    let db = null;
    let auth = null;
    try {
      firebase.initializeApp(firebaseConfig);
      db = firebase.firestore();
      // settings() must run before any other Firestore call.
      db.settings({ ignoreUndefinedProperties: true, merge: true });
      // Firestore's own offline cache queues writes made offline and replays them later.
      db.enablePersistence({ synchronizeTabs: true }).catch(e => console.warn('Firestore offline cache unavailable:', e.code));
      auth = firebase.auth();
    } catch (e) {
      console.warn("Firebase unavailable, running local-only.", e);
    }
    const safeStorage = {
      get: (k, fb) => { try { return localStorage.getItem(k) || fb; } catch(e) { return fb; } },
      set: (k, v) => { try { localStorage.setItem(k, v); } catch(e) {} }
    };

    // Households: each one is its own Firestore document. Who may open which is decided only by
    // the Firestore rules (no email addresses in this file); the app shows the ones you can open.
    const HOUSEHOLD_IDS = ['house_finanzen_state', 'household_2', 'household_3'];
    let activeHousehold = (() => { const v = safeStorage.get('budget_household', HOUSEHOLD_IDS[0]); return HOUSEHOLD_IDS.includes(v) ? v : HOUSEHOLD_IDS[0]; })();
    const stateDocRef = () => db.collection('monthly_logs').doc(activeHousehold);
    // Device cache per household (the first keeps its old key).
    const cacheKey = (base) => activeHousehold === HOUSEHOLD_IDS[0] ? base : `${base}:${activeHousehold}`;
