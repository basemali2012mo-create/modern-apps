(function () {
  const STORAGE_KEY = 'modern_apps_data_v1';
  const CHANNEL_NAME = 'modern_apps_sync_v1';
  const CLOUD_ENABLED = false; // غيّرها إلى true بعد إضافة إعدادات Firebase

  const SEED_DATA = {
    users: [],
    apps: [
      { id: 1, name: 'آلة حاسبة خفيفة', version: '1.0.0', desc: 'آلة حاسبة سريعة للعمليات الأساسية.', dev: 'باسم علي', devId: '20126002', downloads: 124, status: 'approved', type: 'new', fee: 10 },
      { id: 2, name: 'ملاحظات خفيفة', version: '1.0.0', desc: 'دفتر ملاحظات سريع وحفظ تلقائي.', dev: 'باسم علي', devId: '20126002', downloads: 89, status: 'approved', type: 'new', fee: 10 }
    ]
  };

  const channel = ('BroadcastChannel' in window) ? new BroadcastChannel(CHANNEL_NAME) : null;
  let db = null;

  function loadLocal() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA));
    return JSON.parse(JSON.stringify(SEED_DATA));
  }

  function saveLocal(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (channel) channel.postMessage({ type: 'updated', at: Date.now() });
  }

  function initCloud(firebaseConfig) {
    if (!CLOUD_ENABLED || !window.firebase) return false;
    if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    return true;
  }

  async function getApps() {
    if (db) {
      const snap = await db.collection('apps').orderBy('id', 'desc').get();
      return snap.docs.map(d => d.data());
    }
    return loadLocal().apps;
  }

  async function submitApp(payload) {
    if (db) {
      await db.collection('apps').doc(String(payload.id)).set(payload);
      return payload;
    }
    const data = loadLocal();
    data.apps.push(payload);
    saveLocal(data);
    return payload;
  }

  async function setAppStatus(id, status) {
    if (db) {
      await db.collection('apps').doc(String(id)).update({ status });
      return;
    }
    const data = loadLocal();
    const app = data.apps.find(a => String(a.id) === String(id));
    if (app) { app.status = status; saveLocal(data); }
  }

  async function deleteApp(id) {
    if (db) {
      await db.collection('apps').doc(String(id)).delete();
      return;
    }
    const data = loadLocal();
    data.apps = data.apps.filter(a => String(a.id) !== String(id));
    saveLocal(data);
  }

  async function incrementDownloads(id) {
    if (db) {
      const ref = db.collection('apps').doc(String(id));
      await db.runTransaction(async tx => {
        const doc = await tx.get(ref);
        if (doc.exists) tx.update(ref, { downloads: (doc.data().downloads || 0) + 1 });
      });
      return;
    }
    const data = loadLocal();
    const app = data.apps.find(a => String(a.id) === String(id));
    if (app) { app.downloads = (app.downloads || 0) + 1; saveLocal(data); }
  }

  function subscribe(callback) {
    const notify = async () => callback(await getApps());
    notify();

    if (db) {
      return db.collection('apps').onSnapshot(snap => {
        callback(snap.docs.map(d => d.data()));
      });
    }

    const onStorage = e => { if (e.key === STORAGE_KEY) notify(); };
    const onMsg = () => notify();
    window.addEventListener('storage', onStorage);
    if (channel) channel.addEventListener('message', onMsg);

    return () => {
      window.removeEventListener('storage', onStorage);
      if (channel) channel.removeEventListener('message', onMsg);
    };
  }

  window.ModernAppsBridge = {
    loadLocal, saveLocal, initCloud, getApps,
    submitApp, setAppStatus, deleteApp, incrementDownloads, subscribe
  };
})();
