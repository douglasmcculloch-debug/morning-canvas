/* ==========================================================
   Morning Canvas — Interactive & Auto-Updating Logic
   Zero external dependencies · Works offline & over file://
   ========================================================== */

(() => {
  const SUPABASE_URL = "https://cvopvvxnvmxglxhoesyu.supabase.co";
  const SUPABASE_KEY = "sb_publishable_TBQ9n1PtCRDtX2vtnHt1AQ_y_4U3JkK";
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const CALCIUM_GOAL = 1200;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 50; // ~314.159
  const AUTO_REFRESH_SECONDS = 300; // 5 minutes
  const WEATHER_REFRESH_MS = 15 * 60 * 1000; // 15 minutes
  const STORAGE_KEY = "morningCanvas.cloud.v4";
  const LEGACY_STORAGE_KEYS = ["morningCanvas.state.v3", "morningCanvas.state.v2", "morningCanvas.state.v1"];

  let currentUser = null;
  let renewalsData = [];
  let homesteadData = [];
  let homesteadUpdatedAt = null;
  let punchListItems = [];
  let editingPunchId = null;
  let cloudSaveTimer = null;
  let lastLocalPushAt = 0;
  let realtimeChannel = null;
  let appBooted = false;
  let buddyStarted = false;

  const DEFAULT_CALCIUM_ITEMS = [
    { id: "milk", name: "Milk (dairy or fortified almond)", serving: "1 cup", mg: 300, category: "dairy" },
    { id: "yogurt", name: "Greek or plain yogurt", serving: "1 cup", mg: 250, category: "dairy" },
    { id: "cheese", name: "Cheddar or Swiss cheese", serving: "1.5 oz", mg: 300, category: "dairy" },
    { id: "cottage", name: "Cottage cheese", serving: "½ cup", mg: 110, category: "dairy" },
    { id: "oj", name: "Calcium-fortified orange juice", serving: "1 cup", mg: 300, category: "plant" },
    { id: "tofu", name: "Firm tofu (calcium-set)", serving: "½ cup", mg: 250, category: "plant" },
    { id: "greens", name: "Cooked kale or collard greens", serving: "1 cup", mg: 180, category: "plant" },
    { id: "chia", name: "Chia seeds", serving: "2 tbsp", mg: 180, category: "plant" },
    { id: "almonds", name: "Almonds", serving: "1 oz handful", mg: 75, category: "plant" },
    { id: "broccoli", name: "Steamed broccoli", serving: "½ cup", mg: 30, category: "plant" },
    { id: "sardines", name: "Canned sardines (with bones)", serving: "3 oz", mg: 325, category: "supplement" },
    { id: "pill", name: "Calcium supplement", serving: "1 tablet/chew", mg: 500, category: "supplement" }
  ];

  const ONE_A_DAY_50_FACTS = {
    brand: "One A Day · Bayer",
    serving: "1 tablet daily, with food",
    supports: ["Heart", "Eye", "Blood Pressure", "Brain", "Energy", "Immune"],
    allergenNote: "Free of artificial flavors/sweeteners, fish/shellfish, egg & dairy allergens.",
    nutrients: [
      { name: "Vitamin A", note: "11% beta-carotene", amount: "940 mcg", dv: "104%" },
      { name: "Vitamin C", amount: "120 mg", dv: "133%" },
      { name: "Vitamin D", amount: "17.5 mcg (700 IU)", dv: "88%" },
      { name: "Vitamin E", amount: "11.4 mg", dv: "76%" },
      { name: "Vitamin K", amount: "20 mcg", dv: "17%" },
      { name: "Thiamin (B₁)", amount: "4.5 mg", dv: "375%" },
      { name: "Riboflavin (B₂)", amount: "3.4 mg", dv: "262%" },
      { name: "Niacin", amount: "20 mg", dv: "125%" },
      { name: "Vitamin B₆", amount: "6 mg", dv: "353%" },
      { name: "Folate", note: "400 mcg folic acid", amount: "665 mcg DFE", dv: "166%" },
      { name: "Vitamin B₁₂", amount: "25 mcg", dv: "1042%" },
      { name: "Biotin", amount: "30 mcg", dv: "100%" },
      { name: "Pantothenic Acid", amount: "15 mg", dv: "300%" },
      { name: "Calcium", amount: "120 mg", dv: "9%", calciumHighlight: true },
      { name: "Iodine", amount: "150 mcg", dv: "100%" },
      { name: "Magnesium", amount: "110 mg", dv: "26%" },
      { name: "Zinc", amount: "24 mg", dv: "218%" },
      { name: "Selenium", amount: "117 mcg", dv: "213%" },
      { name: "Copper", amount: "2.2 mg", dv: "244%" },
      { name: "Manganese", amount: "4.2 mg", dv: "183%" },
      { name: "Chromium", amount: "180 mcg", dv: "514%" },
      { name: "Molybdenum", amount: "90 mcg", dv: "200%" },
      { name: "Lycopene", amount: "370 mcg", dv: "*" }
    ]
  };

  const DEFAULT_VITAMINS = [
    {
      id: "multi_one_a_day_50",
      name: "One A Day Men's 50+ Multivitamin",
      dose: "1 tablet daily, with food · 23 nutrients",
      calciumMg: 120,
      isMulti: true,
      facts: ONE_A_DAY_50_FACTS
    },
    { id: "vit_d3", name: "Vitamin D₃", dose: "1,000–2,000 IU · with food" },
    { id: "vit_omega3", name: "Omega-3 Fish Oil", dose: "1 softgel · with meal" },
    { id: "vit_magnesium", name: "Magnesium", dose: "1 capsule · evening" }
  ];

  const DEFAULT_HEALTH_COLLAPSED = {
    card: false,
    calcium: false,
    calciumFoods: false,
    vitamins: false,
    hydration: false,
    checkins: false,
    multiFacts: true
  };

  const DEFAULT_HABITS = [
    { id: "vitd", label: "Vitamin D (helps calcium absorb)" },
    { id: "walk", label: "15-minute daylight walk" },
    { id: "stretch", label: "Quick neck & shoulder stretch" },
    { id: "meds", label: "Evening check-in / unwind" }
  ];

  const DEFAULT_LINKS = [
    { label: "HyperEyz", url: "https://douglasmcculloch-debug.github.io/hypereyz/" },
    { label: "SubTracker", url: "https://douglasmcculloch-debug.github.io/subtracker/" },
    { label: "PuzzleSwap", url: "https://douglasmcculloch-debug.github.io/puzzleswap/" },
    { label: "SeasonKeeper", url: "http://localhost:8790/" },
    { label: "StillForm", url: "https://douglasmcculloch-debug.github.io/stillform/" },
    { label: "Google Keep", url: "https://keep.google.com/" },
    { label: "Gmail", url: "https://mail.google.com" },
    { label: "Calendar", url: "https://calendar.google.com" },
    { label: "Drive", url: "https://drive.google.com" },
    { label: "Yahoo Finance", url: "https://finance.yahoo.com" },
    { label: "Weather.gov", url: "https://weather.gov" },
    { label: "NYTimes", url: "https://www.nytimes.com" },
    { label: "Maps", url: "https://maps.google.com" }
  ];

  const ZONE_META = [
    { id: "gameday", title: "Luca's Rink Weather & Travel", span: "span-12" },
    { id: "weather", title: "Local Weather", span: "span-3" },
    { id: "calendar", title: "Calendar at a Glance", span: "span-3" },
    { id: "renewals", title: "Renewals Due Soon", span: "span-3" },
    { id: "homestead", title: "This Week on the Homestead", span: "span-3" },
    { id: "calcium", title: "Daily Health", span: "span-4" },
    { id: "punchlist", title: "Punch List", span: "span-4" },
    { id: "emails", title: "Daily Emails", span: "span-4" },
    { id: "focus", title: "Focus Studio", span: "span-4" },
    { id: "markets", title: "Market Pulse", span: "span-8" }
  ];

  const LAYOUT_PRESETS = {
    glance: {
      density: "glance",
      order: ["gameday", "weather", "calendar", "renewals", "homestead", "calcium", "punchlist", "emails", "focus", "markets"],
      spans: {
        gameday: "span-12",
        weather: "span-3",
        calendar: "span-3",
        renewals: "span-3",
        homestead: "span-3",
        calcium: "span-4",
        punchlist: "span-4",
        emails: "span-4",
        focus: "span-4",
        markets: "span-8"
      }
    },
    threeCol: {
      density: "glance",
      order: ["gameday", "weather", "calendar", "renewals", "homestead", "calcium", "punchlist", "emails", "focus", "markets"],
      spans: {
        gameday: "span-12",
        weather: "span-4",
        calendar: "span-4",
        renewals: "span-4",
        homestead: "span-4",
        calcium: "span-4",
        punchlist: "span-4",
        emails: "span-4",
        focus: "span-4",
        markets: "span-4"
      }
    },
    cozy: {
      density: "cozy",
      order: ["gameday", "weather", "calendar", "renewals", "homestead", "punchlist", "calcium", "emails", "focus", "markets"],
      spans: {
        gameday: "span-12",
        weather: "span-4",
        calendar: "span-4",
        renewals: "span-4",
        homestead: "span-6",
        punchlist: "span-6",
        calcium: "span-6",
        emails: "span-6",
        focus: "span-6",
        markets: "span-6"
      }
    }
  };

  const QUOTES = [
    { text: "“Calm progress compounds faster than hurried perfection.”", author: "Morning Note" },
    { text: "“Small daily anchors turn a busy week into a steady one.”", author: "Daily Rhythm" },
    { text: "“You only need to do the next right thing clearly.”", author: "Focus Reminder" },
    { text: "“Tend to the basics — daylight, water, nourishment, and rest.”", author: "Wellness Note" },
    { text: "“Protect one quiet hour today before the inbox speaks.”", author: "Excite Spirit" }
  ];

  const localDateKey = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const todayKey = () => localDateKey(new Date());

  const defaultState = () => ({
    theme: "light",
    mood: "slate",
    cardStyle: "colorblock",
    density: "glance",
    preset: "glance",
    activeFilter: "all",
    searchEngine: "google",
    emailTab: "all",
    calendarFilter: "all",
    renewalsWindow: "30",
    homesteadWindow: "7",
    gameDayFilter: "all",
    gameDayCollapsed: false,
    punchFilter: "open",
    buddy: { size: "m", shell: "auto", customColor: "#2563eb" },
    calTab: "all",
    focusMode: "top3",
    weatherLoc: null,
    links: DEFAULT_LINKS,
    layoutOrder: [...LAYOUT_PRESETS.glance.order],
    zoneSpans: { ...LAYOUT_PRESETS.glance.spans },
    hiddenZones: [],
    customCalcium: [],
    customVitamins: [],
    hiddenDefaultVitamins: [],
    healthCollapsed: { ...DEFAULT_HEALTH_COLLAPSED },
    calciumHistory: {}, // { 'YYYY-MM-DD': totalMg }
    dailyDate: todayKey(),
    daily: {
      calciumCounts: {}, // { itemId: qty }
      vitamins: {}, // { vitaminId: boolean }
      water: 0,
      habits: {},
      intention: "",
      top3: [
        { text: "", done: false, primary: true },
        { text: "", done: false, primary: false },
        { text: "", done: false, primary: false }
      ],
      parking: [],
      focusSessions: 0
    }
  });

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const legacyRaw = LEGACY_STORAGE_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
        if (!legacyRaw) return defaultState();
        const legacy = JSON.parse(legacyRaw);
        const base = defaultState();
        return {
          ...base,
          density: legacy.density || base.density,
          preset: legacy.preset || base.preset,
          layoutOrder: Array.isArray(legacy.layoutOrder) ? legacy.layoutOrder : base.layoutOrder,
          zoneSpans: legacy.zoneSpans ? { ...base.zoneSpans, ...legacy.zoneSpans } : base.zoneSpans,
          hiddenZones: Array.isArray(legacy.hiddenZones) ? legacy.hiddenZones : [],
          daily: { ...base.daily, ...(legacy.daily || {}), vitamins: (legacy.daily && legacy.daily.vitamins) || {} },
          links: Array.isArray(legacy.links) ? legacy.links : base.links,
          customCalcium: Array.isArray(legacy.customCalcium) ? legacy.customCalcium : [],
          calciumHistory: legacy.calciumHistory || {},
          weatherLoc: legacy.weatherLoc || null,
          dailyDate: legacy.dailyDate || base.dailyDate
        };
      }
      const parsed = JSON.parse(raw);
      const base = defaultState();
      const merged = {
        ...base,
        ...parsed,
        daily: { ...base.daily, ...(parsed.daily || {}), vitamins: (parsed.daily && parsed.daily.vitamins) || {} },
        links: Array.isArray(parsed.links) ? parsed.links : base.links,
        customCalcium: Array.isArray(parsed.customCalcium) ? parsed.customCalcium : [],
        customVitamins: Array.isArray(parsed.customVitamins) ? parsed.customVitamins : [],
        hiddenDefaultVitamins: Array.isArray(parsed.hiddenDefaultVitamins) ? parsed.hiddenDefaultVitamins : [],
        healthCollapsed: { ...DEFAULT_HEALTH_COLLAPSED, ...(parsed.healthCollapsed || {}) },
        layoutOrder: Array.isArray(parsed.layoutOrder) ? parsed.layoutOrder : base.layoutOrder,
        zoneSpans: { ...base.zoneSpans, ...(parsed.zoneSpans || {}) },
        hiddenZones: Array.isArray(parsed.hiddenZones) ? parsed.hiddenZones : [],
        calciumHistory: parsed.calciumHistory || {}
      };
      // Roll over daily trackers cleanly at midnight
      const nowKey = todayKey();
      if (merged.dailyDate !== nowKey) {
        const prevTotal = computeCalciumTotal(merged);
        if (prevTotal > 0) merged.calciumHistory[merged.dailyDate] = prevTotal;
        merged.dailyDate = nowKey;
        merged.daily = {
          ...base.daily,
          parking: merged.daily.parking || []
        };
      }
      // Ensure HyperEyz, SubTracker, PuzzleSwap, SeasonKeeper & Google Keep shortcuts are present
      if (!merged.links.some((l) => l && (l.label === "Google Keep" || (l.url && l.url.includes("keep.google.com"))))) {
        merged.links.unshift({ label: "Google Keep", url: "https://keep.google.com/" });
      }
      if (!merged.links.some((l) => l && l.label === "StillForm")) {
      merged.links.unshift({ label: "StillForm", url: "https://douglasmcculloch-debug.github.io/stillform/" });
    }
    if (!merged.links.some((l) => l && l.label === "SeasonKeeper")) {
        merged.links.unshift({ label: "SeasonKeeper", url: "http://localhost:8790/" });
      }
      if (!merged.links.some((l) => l && l.label === "PuzzleSwap")) {
        merged.links.unshift({ label: "PuzzleSwap", url: "https://douglasmcculloch-debug.github.io/puzzleswap/" });
      }
      if (!merged.links.some((l) => l && l.label === "SubTracker")) {
        merged.links.unshift({ label: "SubTracker", url: "https://douglasmcculloch-debug.github.io/subtracker/" });
      }
      if (!merged.links.some((l) => l && l.label === "HyperEyz")) {
        merged.links.unshift({ label: "HyperEyz", url: "https://douglasmcculloch-debug.github.io/hypereyz/" });
      }
      // Ensure gameday is placed cleanly at top if missing from older saved layouts
      if (!merged.layoutOrder.includes("gameday")) {
        merged.layoutOrder.unshift("gameday");
      }
      // Ensure renewals sits right next to calendar if missing from older saved layouts
      if (!merged.layoutOrder.includes("gameday")) {
      merged.layoutOrder.unshift("gameday");
    }
    if (!merged.layoutOrder.includes("renewals")) {
        const calIdx = merged.layoutOrder.indexOf("calendar");
        if (calIdx !== -1) merged.layoutOrder.splice(calIdx + 1, 0, "renewals");
        else merged.layoutOrder.push("renewals");
      }
      if (!merged.layoutOrder.includes("homestead")) {
        const renIdx = merged.layoutOrder.indexOf("renewals");
        if (renIdx !== -1) merged.layoutOrder.splice(renIdx + 1, 0, "homestead");
        else merged.layoutOrder.push("homestead");
      }
      // Ensure punchlist is placed cleanly if missing from older saved layouts
      if (!merged.layoutOrder.includes("punchlist")) {
        const calcIdx = merged.layoutOrder.indexOf("calcium");
        if (calcIdx !== -1) merged.layoutOrder.splice(calcIdx + 1, 0, "punchlist");
        else merged.layoutOrder.push("punchlist");
      }
      // Ensure every known zone is present in layoutOrder
      if (!merged.layoutOrder.includes("punchlist")) {
      const calcIdx = merged.layoutOrder.indexOf("calcium");
      if (calcIdx !== -1) merged.layoutOrder.splice(calcIdx + 1, 0, "punchlist");
      else merged.layoutOrder.push("punchlist");
    }
    const validZoneIds = new Set(ZONE_META.map((z) => z.id));
    merged.layoutOrder = merged.layoutOrder.filter((id) => validZoneIds.has(id));
    merged.hiddenZones = merged.hiddenZones.filter((id) => validZoneIds.has(id));
    ZONE_META.forEach((z) => {
        if (!merged.layoutOrder.includes(z.id)) merged.layoutOrder.push(z.id);
      });
      return merged;
    } catch {
      return defaultState();
    }
  }

  let state = loadState();
  let lastWeatherFetch = 0;
  let countdownSec = AUTO_REFRESH_SECONDS;
  let dataRef = window.DASHBOARD_DATA || {};

  function setCloudBadge(mode, text) {
    const dot = document.getElementById("cloudSyncDot");
    const lbl = document.getElementById("syncLabel");
    if (dot) {
      dot.classList.remove("syncing", "offline");
      if (mode === "syncing") dot.classList.add("syncing");
      else if (mode === "offline") dot.classList.add("offline");
    }
    if (lbl && text) lbl.textContent = text;
  }

  function extractPrefs(st) {
    return {
      theme: st.theme,
      mood: st.mood,
      cardStyle: st.cardStyle,
      density: st.density,
      preset: st.preset,
      activeFilter: st.activeFilter,
      searchEngine: st.searchEngine,
      emailTab: st.emailTab,
      calendarFilter: st.calendarFilter,
      renewalsWindow: st.renewalsWindow || "30",
      gameDayFilter: st.gameDayFilter || "all",
      gameDayCollapsed: Boolean(st.gameDayCollapsed),
      punchFilter: st.punchFilter || "open",
      buddy: st.buddy || { size: "m", shell: "auto", customColor: "#2563eb" },
      calTab: st.calTab,
      focusMode: st.focusMode,
      weatherLoc: st.weatherLoc,
      links: st.links,
      layoutOrder: st.layoutOrder,
      zoneSpans: st.zoneSpans,
      hiddenZones: st.hiddenZones,
      customCalcium: st.customCalcium,
      customVitamins: st.customVitamins || [],
      hiddenDefaultVitamins: st.hiddenDefaultVitamins || [],
      healthCollapsed: { ...DEFAULT_HEALTH_COLLAPSED, ...(st.healthCollapsed || {}) }
    };
  }

  async function pushCloudStateNow() {
    if (!currentUser) return;
    setCloudBadge("syncing", "Syncing…");
    lastLocalPushAt = Date.now();
    const calTotal = computeCalciumTotal(state);
    state.calciumHistory[state.dailyDate] = calTotal;

    try {
      const [resState, resDaily] = await Promise.all([
        sb.from("morning_canvas_state").upsert({
          user_id: currentUser.id,
          prefs: extractPrefs(state),
          calcium_history: state.calciumHistory || {},
          daily_date: state.dailyDate,
          daily: state.daily || {}
        }, { onConflict: "user_id" }),
        sb.from("morning_canvas_daily").upsert({
          user_id: currentUser.id,
          entry_date: state.dailyDate,
          calcium_total_mg: calTotal,
          calcium_counts: state.daily.calciumCounts || {},
          water_glasses: Number(state.daily.water || 0),
          habits: state.daily.habits || {},
          intention: state.daily.intention || "",
          top3: state.daily.top3 || [],
          parking: state.daily.parking || [],
          focus_sessions: Number(state.daily.focusSessions || 0)
        }, { onConflict: "user_id,entry_date" })
      ]);

      if (resState.error || resDaily.error) {
        console.warn("Cloud sync error:", resState.error || resDaily.error);
        setCloudBadge("offline", "Sync retry");
      } else {
        setCloudBadge("ok", "Cloud synced");
        const ftr = document.getElementById("cloudFooterStatus");
        if (ftr) {
          ftr.textContent = `Cloud synced · ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
        }
      }
    } catch (err) {
      console.warn("Cloud push exception:", err);
      setCloudBadge("offline", "Offline");
    }
  }

  function scheduleCloudPush() {
    if (!currentUser) return;
    setCloudBadge("syncing", "Saving…");
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => {
      pushCloudStateNow();
    }, 380);
  }

  function saveState(skipCloud = false) {
    state.calciumHistory[state.dailyDate] = computeCalciumTotal(state);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota ignored gracefully
    }
    if (!skipCloud && currentUser) {
      scheduleCloudPush();
    }
  }

  function allCalciumItems() {
    return [...DEFAULT_CALCIUM_ITEMS, ...state.customCalcium];
  }

  function allVitaminItems(st = state) {
    const hidden = new Set(Array.isArray(st.hiddenDefaultVitamins) ? st.hiddenDefaultVitamins : []);
    const defaults = DEFAULT_VITAMINS.filter((v) => v.isMulti || !hidden.has(v.id));
    const custom = Array.isArray(st.customVitamins) ? st.customVitamins : [];
    return [...defaults, ...custom];
  }

  function getVitaminStats(st = state) {
    const items = allVitaminItems(st);
    const checks = (st.daily && st.daily.vitamins) || {};
    const taken = items.filter((v) => Boolean(checks[v.id])).length;
    const multiTaken = Boolean(checks.multi_one_a_day_50);
    return { taken, total: items.length, multiTaken };
  }

  function computeCalciumTotal(st = state) {
    const items = [...DEFAULT_CALCIUM_ITEMS, ...(st.customCalcium || [])];
    const foodMg = items.reduce((sum, item) => {
      const qty = Number((st.daily && st.daily.calciumCounts && st.daily.calciumCounts[item.id]) || 0);
      return sum + qty * item.mg;
    }, 0);
    const vitChecks = (st.daily && st.daily.vitamins) || {};
    const vitMg = allVitaminItems(st).reduce((sum, vit) => {
      if (vit.calciumMg && vitChecks[vit.id]) return sum + Number(vit.calciumMg);
      return sum;
    }, 0);
    return foodMg + vitMg;
  }

  /* ---------------- Toast helper ---------------- */
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toastPill");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2600);
  }

  /* ---------------- Clock & Greeting ---------------- */
  function updateClock() {
    const now = new Date();
    const h = now.getHours();
    const name = dataRef.userName || "there";
    let greet = "Good evening";
    if (h < 12) greet = "Good morning";
    else if (h < 17) greet = "Good afternoon";
    else if (h < 22) greet = "Good evening";
    else greet = "Quiet evening";

    document.getElementById("greetingText").textContent = `${greet}, ${name}`;
    document.getElementById("dateLine").textContent = now.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });

    const hour12 = h % 12 || 12;
    const min = String(now.getMinutes()).padStart(2, "0");
    document.getElementById("clockTime").textContent = `${hour12}:${min}`;
    document.getElementById("clockAmPm").textContent = h >= 12 ? "PM" : "AM";

    // Handle midnight rollover if left open overnight
    if (todayKey() !== state.dailyDate) {
      state = loadState();
      renderAll();
      showToast("Fresh morning! Daily trackers reset.");
    }
  }

  /* ---------------- Theme, Crisp Moods, Pill Colors & Density ---------------- */
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.setAttribute("data-mood", state.mood || "slate");
    document.documentElement.setAttribute("data-card-style", state.cardStyle || "colorblock");
    document.body.setAttribute("data-density", state.density || "glance");

    document.querySelectorAll(".mood-swatch-btn").forEach((btn) => {
      const m = btn.dataset.moodBtn;
      const isActive = (m === "dark" && state.theme === "dark") || (state.theme === "light" && m === (state.mood || "slate"));
      btn.classList.toggle("active", isActive);
    });

    document.querySelectorAll(".card-style-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cardStyleBtn === (state.cardStyle || "colorblock"));
    });

    document.querySelectorAll("[data-preset-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.presetBtn === (state.preset || "glance"));
    });

    const glanceBtn = document.getElementById("densityToggleBtn");
    if (glanceBtn) {
      const lbl = glanceBtn.querySelector("span");
      if (lbl) lbl.textContent = (state.density || "glance") === "glance" ? "Glance" : "Cozy";
      glanceBtn.classList.toggle("arrange-active", (state.density || "glance") === "glance");
    }
  }

  function applyLayoutPreset(name, { resetOrder = false } = {}) {
    const preset = LAYOUT_PRESETS[name];
    if (!preset) return;
    state.preset = name;
    state.density = preset.density;
    if (resetOrder || !Array.isArray(state.layoutOrder) || !state.layoutOrder.length) {
      state.layoutOrder = [...preset.order];
    }
    state.zoneSpans = { ...preset.spans };
    saveState();
    applyTheme();
    applyLayoutAndFilter();
    renderCustomizeList();
  }

  /* ---------------- Quick Search & Launchpad (Drag-to-Reorder) ---------------- */
  let draggedShortcutIdx = null;
  function renderLaunchpad() {
    const wrap = document.getElementById("launchpadPills");
    wrap.innerHTML = "";
    state.links.forEach((link, idx) => {
      const a = document.createElement("a");
      a.className = "shortcut-pill";
      a.href = link.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.draggable = true;
      a.title = `${link.label} — drag to reorder`;
      a.innerHTML = `<span class="shortcut-grip" aria-hidden="true">⋮⋮</span><span>${escapeHtml(link.label)}</span>`;

      a.addEventListener("dragstart", (e) => {
        draggedShortcutIdx = idx;
        a.classList.add("is-dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(idx));
      });
      a.addEventListener("dragend", () => {
        draggedShortcutIdx = null;
        wrap.querySelectorAll(".shortcut-pill").forEach((p) => p.classList.remove("is-dragging", "is-drag-over"));
      });
      a.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (draggedShortcutIdx !== null && draggedShortcutIdx !== idx) {
          a.classList.add("is-drag-over");
        }
      });
      a.addEventListener("dragleave", () => {
        a.classList.remove("is-drag-over");
      });
      a.addEventListener("drop", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const fromIdx = draggedShortcutIdx !== null ? draggedShortcutIdx : parseInt(e.dataTransfer.getData("text/plain"), 10);
        if (isNaN(fromIdx) || fromIdx === idx || fromIdx < 0 || fromIdx >= state.links.length) return;
        const [moved] = state.links.splice(fromIdx, 1);
        state.links.splice(idx, 0, moved);
        saveState();
        renderLaunchpad();
        showToast("Shortcut order saved");
      });

      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "shortcut-remove";
      rm.textContent = "×";
      rm.title = `Remove ${link.label}`;
      rm.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        state.links.splice(idx, 1);
        saveState();
        renderLaunchpad();
      });
      a.appendChild(rm);
      wrap.appendChild(a);
    });
  }

  /* ---------------- Layout, Resize, Arrange & Drag-and-Drop ---------------- */
  let arrangeMode = false;
  let draggedZoneId = null;

  const SPAN_OPTIONS = [
    { val: "w-eighth", label: "⅛" },
    { val: "span-3", label: "¼" },
    { val: "span-4", label: "⅓" },
    { val: "span-5", label: "5/12" },
    { val: "span-6", label: "½" },
    { val: "span-8", label: "⅔" },
    { val: "span-12", label: "Full" }
  ];

  function setupZoneArrangeControls() {
    const grid = document.getElementById("dashboardGrid");
    ZONE_META.forEach((meta) => {
      const card = grid.querySelector(`[data-zone="${meta.id}"]`);
      if (!card || card.dataset.arrangeReady === "true") return;
      card.dataset.arrangeReady = "true";

      // Wrap existing zone tag with a clean 6-dot drag grip
      const header = card.querySelector(".zone-header");
      const tag = header ? header.querySelector(".zone-tag") : null;
      if (tag && !header.querySelector(".zone-title-group")) {
        const group = document.createElement("div");
        group.className = "zone-title-group";
        const grip = document.createElement("button");
        grip.type = "button";
        grip.className = "drag-grip";
        grip.title = "Drag to move this box";
        grip.setAttribute("aria-label", `Drag ${meta.title}`);
        grip.textContent = "⋮⋮";

        // Allow dragging from the grip handle at any time
        grip.addEventListener("pointerdown", () => card.setAttribute("draggable", "true"));
        grip.addEventListener("pointerup", () => {
          if (!arrangeMode) card.setAttribute("draggable", "false");
        });
        group.append(grip);
        tag.parentNode.insertBefore(group, tag);
        group.appendChild(tag);
      }

      // Add compact Arrange toolbar (width pills + ← → nudges)
      const bar = document.createElement("div");
      bar.className = "arrange-toolbar";
      const widthWrap = document.createElement("div");
      widthWrap.className = "width-pills";
      SPAN_OPTIONS.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mini-pill";
        btn.dataset.spanBtn = opt.val;
        btn.textContent = opt.label;
        btn.title = `Set width to ${opt.label}`;
        btn.addEventListener("click", () => {
          state.zoneSpans[meta.id] = opt.val;
          saveState();
          applyLayoutAndFilter();
        });
        widthWrap.appendChild(btn);
      });

      const nudgeWrap = document.createElement("div");
      nudgeWrap.className = "width-pills";
      const leftBtn = document.createElement("button");
      leftBtn.type = "button";
      leftBtn.className = "nudge-btn";
      leftBtn.textContent = "←";
      leftBtn.title = "Move earlier";
      leftBtn.addEventListener("click", () => moveZoneBy(meta.id, -1));

      const rightBtn = document.createElement("button");
      rightBtn.type = "button";
      rightBtn.className = "nudge-btn";
      rightBtn.textContent = "→";
      rightBtn.title = "Move later";
      rightBtn.addEventListener("click", () => moveZoneBy(meta.id, 1));

      nudgeWrap.append(leftBtn, rightBtn);
      bar.append(widthWrap, nudgeWrap);
      if (header) header.after(bar);

      // HTML5 Drag & Drop handlers
      card.addEventListener("dragstart", (e) => {
        draggedZoneId = meta.id;
        card.classList.add("dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", meta.id);
        }
      });

      card.addEventListener("dragend", () => {
        draggedZoneId = null;
        document.querySelectorAll(".zone-pill").forEach((c) => {
          c.classList.remove("dragging", "drag-over");
          if (!arrangeMode) c.setAttribute("draggable", "false");
        });
      });

      card.addEventListener("dragover", (e) => {
        if (!draggedZoneId || draggedZoneId === meta.id) return;
        e.preventDefault();
        card.classList.add("drag-over");
      });

      card.addEventListener("dragleave", () => {
        card.classList.remove("drag-over");
      });

      card.addEventListener("drop", (e) => {
        e.preventDefault();
        card.classList.remove("drag-over");
        const fromId = draggedZoneId || (e.dataTransfer && e.dataTransfer.getData("text/plain"));
        if (!fromId || fromId === meta.id) return;
        const fromIdx = state.layoutOrder.indexOf(fromId);
        const toIdx = state.layoutOrder.indexOf(meta.id);
        if (fromIdx === -1 || toIdx === -1) return;
        const [moved] = state.layoutOrder.splice(fromIdx, 1);
        state.layoutOrder.splice(toIdx, 0, moved);
        saveState();
        applyLayoutAndFilter();
        showToast("Pill box moved!");
      });
    });
  }

  function moveZoneBy(id, delta) {
    const idx = state.layoutOrder.indexOf(id);
    const next = idx + delta;
    if (idx === -1 || next < 0 || next >= state.layoutOrder.length) return;
    [state.layoutOrder[idx], state.layoutOrder[next]] = [state.layoutOrder[next], state.layoutOrder[idx]];
    saveState();
    applyLayoutAndFilter();
    renderCustomizeList();
  }

  function setArrangeMode(on) {
    arrangeMode = Boolean(on);
    document.body.classList.toggle("arrange-mode", arrangeMode);
    const btn = document.getElementById("arrangeBtn");
    if (btn) {
      btn.classList.toggle("arrange-active", arrangeMode);
      const lbl = btn.querySelector("span");
      if (lbl) lbl.textContent = arrangeMode ? "Done" : "Move";
    }
    const banner = document.getElementById("arrangeBanner");
    if (banner) banner.classList.toggle("hidden", !arrangeMode);
    document.querySelectorAll(".zone-pill").forEach((c) => {
      c.setAttribute("draggable", arrangeMode ? "true" : "false");
    });
  }

  function applyLayoutAndFilter() {
    setupZoneArrangeControls();
    const grid = document.getElementById("dashboardGrid");
    const isStillformTab = state.activeFilter === "stillform";
    const isTerminalTab = state.activeFilter === "terminal";
    const isEmbeddedTab = isStillformTab || isTerminalTab;

    if (grid) grid.classList.toggle("hidden", isEmbeddedTab);

    const sfPanel = document.getElementById("stillformTabPanel");
    if (sfPanel) {
      sfPanel.classList.toggle("hidden", !isStillformTab);
      if (isStillformTab) {
        const frame = document.getElementById("stillformEmbedFrame");
        if (frame && !frame.getAttribute("src")) {
          frame.setAttribute("src", "https://douglasmcculloch-debug.github.io/stillform/");
        }
      }
    }

    const termPanel = document.getElementById("terminalTabPanel");
    if (termPanel) {
      termPanel.classList.toggle("hidden", !isTerminalTab);
      if (isTerminalTab) {
        const frame = document.getElementById("terminalEmbedFrame");
        if (frame && !frame.getAttribute("src")) {
          frame.setAttribute("src", "terminal.html?v=1");
        }
      }
    }

    state.layoutOrder.forEach((zoneId) => {
      const card = grid.querySelector(`[data-zone="${zoneId}"]`);
      if (!card) return;
      grid.appendChild(card);

      // Apply saved width span
      const meta = ZONE_META.find((z) => z.id === zoneId);
      const span = (state.zoneSpans && state.zoneSpans[zoneId]) || (meta ? meta.span : "span-3");
      card.classList.remove("w-eighth", "span-3", "span-4", "span-5", "span-6", "span-8", "span-12");
      card.classList.add(span);
      card.querySelectorAll("[data-span-btn]").forEach((b) => {
        b.classList.toggle("active", b.dataset.spanBtn === span);
      });

      const isHiddenByUser = state.hiddenZones.includes(zoneId);
      const cats = (card.getAttribute("data-category") || "").split(/\s+/).filter(Boolean);
      const matchesFilter = state.activeFilter === "all" || cats.includes(state.activeFilter);
      card.classList.toggle("hidden-zone", isEmbeddedTab || isHiddenByUser || !matchesFilter);
    });

    document.querySelectorAll("#zoneFilterPills .filter-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.filter === state.activeFilter);
    });
  }

  function renderCustomizeList() {
    const list = document.getElementById("layoutControlList");
    list.innerHTML = "";
    state.layoutOrder.forEach((id, idx) => {
      const meta = ZONE_META.find((z) => z.id === id);
      if (!meta) return;
      const hidden = state.hiddenZones.includes(id);
      const curSpan = (state.zoneSpans && state.zoneSpans[id]) || meta.span;

      const li = document.createElement("li");
      li.className = "layout-row";
      li.innerHTML = `<span>${escapeHtml(meta.title)}</span>`;

      const actions = document.createElement("div");
      actions.className = "layout-row-actions";

      const spanSelect = document.createElement("select");
      spanSelect.className = "mini-pill";
      spanSelect.style.background = "var(--surface-solid)";
      SPAN_OPTIONS.forEach((opt) => {
        const o = document.createElement("option");
        o.value = opt.val;
        o.textContent = opt.label;
        if (opt.val === curSpan) o.selected = true;
        spanSelect.appendChild(o);
      });
      spanSelect.addEventListener("change", () => {
        state.zoneSpans[id] = spanSelect.value;
        saveState();
        applyLayoutAndFilter();
      });

      const up = document.createElement("button");
      up.className = "pill-btn-ghost";
      up.textContent = "↑";
      up.disabled = idx === 0;
      up.addEventListener("click", () => moveZoneBy(id, -1));

      const down = document.createElement("button");
      down.className = "pill-btn-ghost";
      down.textContent = "↓";
      down.disabled = idx === state.layoutOrder.length - 1;
      down.addEventListener("click", () => moveZoneBy(id, 1));

      const toggle = document.createElement("button");
      toggle.className = hidden ? "pill-btn-ghost" : "pill-btn-solid";
      toggle.textContent = hidden ? "Hidden" : "Visible";
      toggle.addEventListener("click", () => {
        if (hidden) {
          state.hiddenZones = state.hiddenZones.filter((z) => z !== id);
        } else {
          state.hiddenZones.push(id);
        }
        saveState();
        applyLayoutAndFilter();
        renderCustomizeList();
      });

      actions.append(spanSelect, up, down, toggle);
      li.appendChild(actions);
      list.appendChild(li);
    });
  }

  /* ---------------- Weather (Live Open-Meteo!) ---------------- */
  function wmoToInfo(code, isDay = 1) {
    if (code === 0) return { label: isDay ? "Clear sky" : "Clear night", icon: isDay ? "☀️" : "🌙" };
    if ([1, 2].includes(code)) return { label: "Partly cloudy", icon: isDay ? "⛅" : "☁️" };
    if (code === 3) return { label: "Overcast", icon: "☁️" };
    if ([45, 48].includes(code)) return { label: "Misty / fog", icon: "🌫️" };
    if ([51, 53, 55, 56, 57].includes(code)) return { label: "Light drizzle", icon: "🌦️" };
    if ([61, 63, 65, 80, 81, 82].includes(code)) return { label: "Rain", icon: "🌧️" };
    if ([66, 67, 71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snow / mix", icon: "❄️" };
    if ([95, 96, 99].includes(code)) return { label: "Storms", icon: "⛈️" };
    return { label: "Fair", icon: "🌤️" };
  }

  function renderWeather(w, cityName) {
    document.getElementById("weatherCityLabel").textContent = cityName;
    document.getElementById("weatherIcon").textContent = w.icon;
    document.getElementById("weatherTemp").textContent = `${Math.round(w.temp)}°`;
    document.getElementById("weatherCond").textContent = w.condition;
    document.getElementById("weatherHiLo").textContent = `H ${Math.round(w.high)}° · L ${Math.round(w.low)}°`;
    document.getElementById("weatherFeels").textContent = `${Math.round(w.feelsLike)}°`;
    document.getElementById("weatherWind").textContent = `${Math.round(w.windMph)} mph`;
    document.getElementById("weatherHumidity").textContent = `${Math.round(w.humidity)}%`;
    document.getElementById("weatherPrecip").textContent = `${Math.round(w.precipChance)}%`;

    const strip = document.getElementById("forecastStrip");
    strip.innerHTML = "";
    (w.daily || []).slice(0, 5).forEach((d) => {
      const div = document.createElement("div");
      div.className = "forecast-pill";
      div.innerHTML = `
        <span class="forecast-day">${escapeHtml(d.day)}</span>
        <span class="forecast-icon" aria-hidden="true">${d.icon}</span>
        <span class="forecast-hi">${Math.round(d.hi)}°</span>
        <span class="forecast-lo">${Math.round(d.lo)}°</span>
      `;
      strip.appendChild(div);
    });

    document.getElementById("weatherUpdated").textContent = w.source;
  }

  async function fetchLiveWeather(force = false) {
    const loc = state.weatherLoc || dataRef.location || { name: "South Kent, CT (06785)", lat: 41.7037, lon: -73.4478 };
    if (!force && Date.now() - lastWeatherFetch < WEATHER_REFRESH_MS && lastWeatherFetch > 0) return;

    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
        `&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=5`;

      const res = await fetch(url);
      if (!res.ok) throw new Error("Weather request failed");
      const json = await res.json();
      const c = json.current;
      const d = json.daily;
      const info = wmoToInfo(c.weather_code, c.is_day);

      const daily = d.time.map((dateStr, i) => {
        const dt = new Date(dateStr + "T12:00:00");
        const day = dt.toLocaleDateString("en-US", { weekday: "short" });
        const dInfo = wmoToInfo(d.weather_code[i], 1);
        return {
          day,
          icon: dInfo.icon,
          hi: d.temperature_2m_max[i],
          lo: d.temperature_2m_min[i]
        };
      });

      const weatherObj = {
        temp: c.temperature_2m,
        feelsLike: c.apparent_temperature,
        condition: info.label,
        icon: info.icon,
        high: d.temperature_2m_max[0],
        low: d.temperature_2m_min[0],
        windMph: c.wind_speed_10m,
        humidity: c.relative_humidity_2m,
        precipChance: d.precipitation_probability_max[0] ?? 0,
        daily,
        source: `Live via Open-Meteo · ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
      };

      lastWeatherFetch = Date.now();
      renderWeather(weatherObj, loc.name);
    } catch {
      if (dataRef.weatherFallback) {
        renderWeather(dataRef.weatherFallback, loc.name);
      }
    }
  }

  async function searchAndSetCity(query) {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
      const res = await fetch(url);
      const json = await res.json();
      if (!json.results || !json.results.length) {
        showToast("City not found — try a nearby town.");
        return;
      }
      const r = json.results[0];
      const label = r.admin1 ? `${r.name}, ${r.admin1}` : `${r.name}, ${r.country_code}`;
      state.weatherLoc = { name: label, lat: r.latitude, lon: r.longitude };
      saveState();
      document.getElementById("weatherCityForm").classList.add("hidden");
      await fetchLiveWeather(true);
      showToast(`Weather updated for ${label}`);
    } catch {
      showToast("Couldn't reach geocoding right now.");
    }
  }

  /* ---------------- Calendar ---------------- */
  function eventDateKey(ev) {
    if (!ev || !ev.start) return "";
    if (ev.allDay) return String(ev.start).slice(0, 10);
    const parsed = new Date(ev.start);
    if (!Number.isNaN(parsed.getTime())) return localDateKey(parsed);
    return String(ev.start).slice(0, 10);
  }

  function renderCalendar() {
    const allEvents = Array.isArray(dataRef.events) ? dataRef.events : [];
    const list = document.getElementById("calendarList");
    list.innerHTML = "";

    // Build calendar filter pills dynamically from connected calendars + event sources
    const calMap = new Map();
    (Array.isArray(dataRef.calendars) ? dataRef.calendars : []).forEach((c) => {
      if (c && c.id) {
        calMap.set(c.id, {
          id: c.id,
          name: c.shortName || c.name || c.id,
          color: c.color || "#0b6e78",
          count: 0
        });
      }
    });
    allEvents.forEach((ev) => {
      const cid = ev.calendarId || "primary";
      if (!calMap.has(cid)) {
        calMap.set(cid, {
          id: cid,
          name: ev.calendarName || "My Calendar",
          color: ev.calendarColor || "#0b6e78",
          count: 0
        });
      }
      calMap.get(cid).count += 1;
    });

    const activeCalendars = Array.from(calMap.values()).filter((c) => c.count > 0);
    if (state.calendarFilter !== "all" && !activeCalendars.some((c) => c.id === state.calendarFilter)) {
      state.calendarFilter = "all";
    }

    const filterBar = document.getElementById("calendarFilterBar");
    if (filterBar) {
      filterBar.innerHTML = "";
      if (activeCalendars.length > 1) {
        filterBar.classList.remove("hidden");
        const allBtn = document.createElement("button");
        allBtn.type = "button";
        allBtn.className = "cal-filter-pill" + (state.calendarFilter === "all" ? " active" : "");
        allBtn.textContent = `All (${allEvents.length})`;
        allBtn.addEventListener("click", () => {
          state.calendarFilter = "all";
          saveState();
          renderCalendar();
        });
        filterBar.appendChild(allBtn);

        activeCalendars.forEach((c) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "cal-filter-pill" + (state.calendarFilter === c.id ? " active" : "");
          btn.innerHTML = `<span class="cal-source-dot" style="background:${escapeHtml(c.color)}"></span><span>${escapeHtml(c.name)}</span>`;
          btn.addEventListener("click", () => {
            state.calendarFilter = c.id;
            saveState();
            renderCalendar();
          });
          filterBar.appendChild(btn);
        });
      } else {
        filterBar.classList.add("hidden");
      }
    }

    const events = allEvents.filter(
      (ev) => state.calendarFilter === "all" || (ev.calendarId || "primary") === state.calendarFilter
    );

    const todayStr = todayKey();
    const todayEvents = events.filter((e) => eventDateKey(e) === todayStr);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = localDateKey(tomorrow);
    const tomorrowEvents = events.filter((e) => eventDateKey(e) === tomorrowStr);

    const summary = document.getElementById("calSummaryPill");
    const calCount = activeCalendars.length;
    if (state.calendarFilter !== "all") {
      const sel = activeCalendars.find((c) => c.id === state.calendarFilter);
      const selName = sel ? sel.name : "Calendar";
      summary.textContent = `${selName} · ${events.length} upcoming event${events.length === 1 ? "" : "s"}`;
    } else if (todayEvents.length) {
      summary.textContent = `${todayEvents.length} item${todayEvents.length > 1 ? "s" : ""} today · ${events.length} upcoming across ${calCount || 1} calendar${calCount === 1 ? "" : "s"}`;
    } else if (tomorrowEvents.length) {
      summary.textContent = `Clear today · Up next tomorrow: ${tomorrowEvents[0].title}`;
    } else {
      summary.textContent = `${events.length} upcoming event${events.length === 1 ? "" : "s"} across ${calCount || 1} calendar${calCount === 1 ? "" : "s"}`;
    }

    events.forEach((ev) => {
      const dateOnly = eventDateKey(ev);
      const dt = new Date(dateOnly + "T12:00:00");
      const dow = dt.toLocaleDateString("en-US", { weekday: "short" });
      const dom = dt.getDate();
      const isToday = dateOnly === todayStr;

      let timeStr = "All day";
      if (!ev.allDay && ev.start) {
        const s = new Date(ev.start);
        timeStr = s.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      }

      const a = document.createElement("a");
      a.className = "cal-item";
      a.href = ev.url || "https://calendar.google.com";
      a.target = "_blank";
      a.rel = "noopener";
      if (ev.calendarColor) {
        a.style.setProperty("--cal-color", ev.calendarColor);
      }

      const chips = [`<span>${escapeHtml(timeStr)}</span>`];
      if (ev.calendarName) {
        const dotColor = ev.calendarColor || "#0b6e78";
        chips.push(
          `<span class="cal-source-pill"><span class="cal-source-dot" style="background:${escapeHtml(dotColor)}"></span>${escapeHtml(ev.calendarName)}</span>`
        );
      }
      if (ev.location) chips.push(`<span>· ${escapeHtml(ev.location)}</span>`);
      if (ev.meet) chips.push(`<span class="tiny-pill pill-meet">Meet</span>`);
      if (ev.overlap) chips.push(`<span class="tiny-pill pill-warn">Overlap</span>`);

      a.innerHTML = `
        <div class="cal-date-badge ${isToday ? "is-today" : ""}">
          <span class="cal-dow">${escapeHtml(dow)}</span>
          <span class="cal-dom">${dom}</span>
        </div>
        <div class="cal-body">
          <div class="cal-title">${escapeHtml(ev.title)}</div>
          <div class="cal-meta">${chips.join("")}</div>
        </div>
      `;
      list.appendChild(a);
    });

    if (!events.length) {
      list.innerHTML = `<li class="focus-helper" style="padding:10px 4px;">No upcoming events found. Enjoy the quiet stretch.</li>`;
    }

    const calNamesList = (Array.isArray(dataRef.calendars) ? dataRef.calendars : [])
      .filter((c) => c && c.selected !== false)
      .map((c) => c.shortName || c.name);
    const calFootNote = calNamesList.length > 1
      ? `${calNamesList.length} Google Calendars · Snapshot ${formatSyncTime(dataRef.generatedAt)}`
      : `Google Calendar · Snapshot ${formatSyncTime(dataRef.generatedAt)}`;
    document.getElementById("calendarUpdated").textContent = calFootNote;
  }

  /* ---------------- Daily Emails ---------------- */
  function renderEmails() {
    const emails = Array.isArray(dataRef.emails) ? dataRef.emails : [];
    const list = document.getElementById("emailList");
    list.innerHTML = "";

    const filtered = emails.filter((m) => state.emailTab === "all" || m.category === state.emailTab);

    filtered.forEach((m) => {
      const a = document.createElement("a");
      a.className = "email-item";
      a.href = m.url || "https://mail.google.com";
      a.target = "_blank";
      a.rel = "noopener";

      const badgeMap = {
        action: `<span class="tiny-pill pill-warn">Action</span>`,
        family: `<span class="tiny-pill pill-family">Family</span>`,
        dev: `<span class="tiny-pill pill-dev">Tech</span>`,
        general: ""
      };

      a.innerHTML = `
        <div class="email-top">
          <div class="email-sender-wrap">
            <span class="email-sender">${escapeHtml(m.sender)}</span>
            ${badgeMap[m.category] || ""}
          </div>
          <span class="email-time">${formatRelativeDate(m.date)}</span>
        </div>
        <div class="email-subject">${escapeHtml(m.subject)}</div>
        <div class="email-snippet">${escapeHtml(m.snippet || "")}</div>
      `;
      list.appendChild(a);
    });

    if (!filtered.length) {
      list.innerHTML = `<li class="focus-helper" style="padding:10px 4px;">All clear in this filter.</li>`;
    }

    document.getElementById("emailsUpdated").textContent =
      `Gmail inbox · Snapshot ${formatSyncTime(dataRef.generatedAt)}`;
  }

  /* ---------------- Daily Health: Calcium, Vitamins & Collapsible Layout ---------------- */
  function updateHealthCompactSummary() {
    const total = computeCalciumTotal();
    const vitStats = getVitaminStats();
    const water = Number((state.daily && state.daily.water) || 0);
    const habitsDone = DEFAULT_HABITS.filter((h) => Boolean(state.daily && state.daily.habits && state.daily.habits[h.id])).length;

    const calMini = document.getElementById("calciumMiniBadge");
    if (calMini) calMini.textContent = `${total.toLocaleString()} / 1,200 mg`;

    const cCal = document.getElementById("healthCompactCal");
    if (cCal) cCal.textContent = `${total.toLocaleString()} / 1,200 mg`;

    const cVit = document.getElementById("healthCompactVit");
    if (cVit) cVit.textContent = vitStats.multiTaken ? `${vitStats.taken} / ${vitStats.total} · Multi ✓` : `${vitStats.taken} / ${vitStats.total}`;

    const cWater = document.getElementById("healthCompactWater");
    if (cWater) cWater.textContent = `${water} / 8`;

    const cHabits = document.getElementById("healthCompactHabits");
    if (cHabits) cHabits.textContent = `${habitsDone} / ${DEFAULT_HABITS.length}`;
  }

  function renderHealthLayout() {
    const hc = { ...DEFAULT_HEALTH_COLLAPSED, ...(state.healthCollapsed || {}) };
    state.healthCollapsed = hc;

    const zone = document.getElementById("healthZone");
    const body = document.getElementById("healthBody");
    const compactBar = document.getElementById("healthCompactBar");
    const reduceBtn = document.getElementById("healthReduceBtn");

    if (zone) zone.classList.toggle("health-reduced", Boolean(hc.card));
    if (body) body.classList.toggle("hidden", Boolean(hc.card));
    if (compactBar) compactBar.classList.toggle("hidden", !hc.card);
    if (reduceBtn) {
      reduceBtn.textContent = hc.card ? "Expand" : "Reduce";
      reduceBtn.setAttribute("aria-expanded", String(!hc.card));
    }

    const sectionMap = [
      { key: "calcium", bodyId: "healthSecCalcium", secAttr: "calcium" },
      { key: "vitamins", bodyId: "healthSecVitamins", secAttr: "vitamins" },
      { key: "hydration", bodyId: "healthSecHydration", secAttr: "hydration" },
      { key: "checkins", bodyId: "healthSecCheckins", secAttr: "checkins" }
    ];

    sectionMap.forEach(({ key, bodyId, secAttr }) => {
      const collapsed = Boolean(hc[key]);
      const secEl = document.querySelector(`.health-subblock[data-health-sec="${secAttr}"]`);
      const bodyEl = document.getElementById(bodyId);
      if (secEl) secEl.classList.toggle("collapsed", collapsed);
      if (bodyEl) bodyEl.classList.toggle("hidden", collapsed);
      document.querySelectorAll(`[data-health-toggle="${key}"]`).forEach((btn) => {
        btn.setAttribute("aria-expanded", String(!collapsed));
        const chev = btn.querySelector(".health-sec-chevron");
        if (chev) chev.textContent = collapsed ? "▸" : "▾";
      });
    });

    const toggleVitBtn = document.getElementById("toggleVitaminsBtn");
    if (toggleVitBtn) {
      toggleVitBtn.textContent = hc.vitamins ? "Show" : "Hide";
      toggleVitBtn.setAttribute("aria-expanded", String(!hc.vitamins));
    }

    const foodsCollapsed = Boolean(hc.calciumFoods);
    const foodsBody = document.getElementById("healthSecCalciumFoods");
    const foodsBtn = document.getElementById("toggleCalciumFoodsBtn");
    if (foodsBody) foodsBody.classList.toggle("hidden", foodsCollapsed);
    if (foodsBtn) {
      foodsBtn.textContent = foodsCollapsed ? "Show foods" : "Hide foods";
      foodsBtn.setAttribute("aria-expanded", String(!foodsCollapsed));
    }

    updateHealthCompactSummary();
  }

  function renderCalcium() {
    const total = computeCalciumTotal();
    const pct = Math.min(total / CALCIUM_GOAL, 1);
    const offset = RING_CIRCUMFERENCE * (1 - pct);

    const ring = document.getElementById("calciumRing");
    if (ring) ring.style.strokeDashoffset = String(offset);
    const totalEl = document.getElementById("calciumTotal");
    if (totalEl) totalEl.textContent = total.toLocaleString();

    const statusPill = document.getElementById("calciumStatusPill");
    const tip = document.getElementById("calciumTip");
    const remaining = Math.max(0, CALCIUM_GOAL - total);

    if (statusPill && tip) {
      if (total >= CALCIUM_GOAL) {
        statusPill.textContent = "Goal reached! 🎉";
        statusPill.classList.add("goal-met");
        tip.textContent = `You hit ${Math.round((total / CALCIUM_GOAL) * 100)}% of your 1,200 mg goal today. Nice consistency!`;
      } else {
        statusPill.textContent = `${remaining.toLocaleString()} mg to go`;
        statusPill.classList.remove("goal-met");
        if (total === 0) {
          tip.textContent = "Check off foods or your multivitamin (+120 mg) as you go.";
        } else if (total < 600) {
          tip.textContent = "Good start! Calcium absorbs best spread across meals (≈500 mg at a time).";
        } else {
          tip.textContent = "Over halfway there — one more yogurt, milk, or green serving gets you close.";
        }
      }
    }

    // Mini 7-day history strip
    const hist = document.getElementById("calciumHistory");
    if (hist) {
      hist.innerHTML = "";
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const val = i === 0 ? total : Number(state.calciumHistory[key] || 0);
        const hPct = Math.max(15, Math.min(100, Math.round((val / CALCIUM_GOAL) * 100)));
        const wrap = document.createElement("div");
        wrap.className = "hist-bar-wrap";
        wrap.title = `${d.toLocaleDateString("en-US", { weekday: "short" })}: ${val} mg`;
        const bar = document.createElement("div");
        bar.className = "hist-bar" + (val >= CALCIUM_GOAL ? " hit" : val > 0 ? " partial" : "");
        bar.style.height = `${hPct}%`;
        wrap.appendChild(bar);
        hist.appendChild(wrap);
      }
    }

    // Checklist items
    const list = document.getElementById("calciumList");
    if (list) {
      list.innerHTML = "";
      const items = allCalciumItems().filter((i) => state.calTab === "all" || i.category === state.calTab);

      items.forEach((item) => {
        const qty = Number(state.daily.calciumCounts[item.id] || 0);
        const li = document.createElement("li");
        li.className = "cal-food-item" + (qty > 0 ? " checked" : "");

        const chk = document.createElement("button");
        chk.type = "button";
        chk.className = "soft-check";
        chk.setAttribute("aria-label", `Toggle ${item.name}`);
        chk.textContent = qty > 0 ? "✓" : "";
        chk.addEventListener("click", () => {
          const before = computeCalciumTotal();
          state.daily.calciumCounts[item.id] = qty > 0 ? 0 : 1;
          saveState();
          renderCalcium();
          if (before < CALCIUM_GOAL && computeCalciumTotal() >= CALCIUM_GOAL) {
            showToast("1,200 mg calcium goal reached for today! 🎉");
          }
        });

        const info = document.createElement("div");
        info.className = "cal-food-info";
        info.innerHTML = `
          <div class="cal-food-name">${escapeHtml(item.name)}</div>
          <div class="cal-food-serving">${escapeHtml(item.serving)}</div>
        `;
        info.addEventListener("click", () => {
          const before = computeCalciumTotal();
          state.daily.calciumCounts[item.id] = qty + 1;
          saveState();
          renderCalcium();
          if (before < CALCIUM_GOAL && computeCalciumTotal() >= CALCIUM_GOAL) {
            showToast("1,200 mg calcium goal reached for today! 🎉");
          }
        });

        const mgEl = document.createElement("span");
        mgEl.className = "cal-food-mg";
        mgEl.textContent = `${qty > 1 ? qty * item.mg : item.mg} mg`;

        li.append(chk, info, mgEl);

        if (qty > 0) {
          const stepper = document.createElement("div");
          stepper.className = "qty-stepper";
          const minus = document.createElement("button");
          minus.type = "button";
          minus.className = "qty-btn";
          minus.textContent = "−";
          minus.addEventListener("click", () => {
            state.daily.calciumCounts[item.id] = Math.max(0, qty - 1);
            saveState();
            renderCalcium();
          });
          const num = document.createElement("span");
          num.className = "qty-num";
          num.textContent = String(qty);
          const plus = document.createElement("button");
          plus.type = "button";
          plus.className = "qty-btn";
          plus.textContent = "+";
          plus.addEventListener("click", () => {
            const before = computeCalciumTotal();
            state.daily.calciumCounts[item.id] = qty + 1;
            saveState();
            renderCalcium();
            if (before < CALCIUM_GOAL && computeCalciumTotal() >= CALCIUM_GOAL) {
              showToast("1,200 mg calcium goal reached for today! 🎉");
            }
          });
          stepper.append(minus, num, plus);
          li.appendChild(stepper);
        }

        list.appendChild(li);
      });
    }

    updateHealthCompactSummary();
  }

  function renderVitamins() {
    const list = document.getElementById("vitaminList");
    if (!list) return;
    list.innerHTML = "";

    if (!state.daily.vitamins || typeof state.daily.vitamins !== "object") {
      state.daily.vitamins = {};
    }

    const items = allVitaminItems();
    const stats = getVitaminStats();
    const badge = document.getElementById("vitaminsCountBadge");
    if (badge) {
      badge.textContent = stats.multiTaken
        ? `${stats.taken} / ${stats.total} · Multi ✓`
        : `${stats.taken} / ${stats.total}`;
    }

    const hc = { ...DEFAULT_HEALTH_COLLAPSED, ...(state.healthCollapsed || {}) };

    items.forEach((vit) => {
      const done = Boolean(state.daily.vitamins[vit.id]);
      const li = document.createElement("li");
      li.className = "vit-item" + (done ? " checked" : "") + (vit.isMulti ? " is-multi" : "");

      const row = document.createElement("div");
      row.className = "vit-item-row";

      const chk = document.createElement("button");
      chk.type = "button";
      chk.className = "soft-check";
      chk.setAttribute("aria-label", `Toggle ${vit.name}`);
      chk.textContent = done ? "✓" : "";

      const toggleVitamin = () => {
        const beforeCa = computeCalciumTotal();
        state.daily.vitamins[vit.id] = !done;
        saveState();
        renderVitamins();
        renderCalcium();
        if (vit.calciumMg && !done) {
          const afterCa = computeCalciumTotal();
          if (beforeCa < CALCIUM_GOAL && afterCa >= CALCIUM_GOAL) {
            showToast("1,200 mg calcium goal reached for today! 🎉");
          } else {
            showToast(`${vit.name} logged (+${vit.calciumMg} mg calcium)`);
          }
        }
      };

      chk.addEventListener("click", toggleVitamin);

      const info = document.createElement("div");
      info.className = "vit-info";
      info.innerHTML = `
        <div class="vit-name">${escapeHtml(vit.name)}</div>
        ${vit.dose ? `<div class="vit-dose">${escapeHtml(vit.dose)}</div>` : ""}
      `;
      info.addEventListener("click", toggleVitamin);

      const actions = document.createElement("div");
      actions.className = "vit-actions";

      if (vit.calciumMg) {
        const caTag = document.createElement("span");
        caTag.className = "vit-ca-pill" + (done ? " active" : "");
        caTag.textContent = `+${vit.calciumMg} mg Ca`;
        caTag.title = "Counts toward your 1,200 mg daily calcium goal when checked";
        actions.appendChild(caTag);
      }

      if (vit.facts) {
        const factsBtn = document.createElement("button");
        factsBtn.type = "button";
        factsBtn.className = "mini-pill vit-facts-btn" + (!hc.multiFacts ? " active" : "");
        factsBtn.textContent = hc.multiFacts ? "Facts ▾" : "Facts ▴";
        factsBtn.setAttribute("aria-expanded", String(!hc.multiFacts));
        factsBtn.title = "View or hide full Supplement Facts from bottle label";
        factsBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          state.healthCollapsed = { ...DEFAULT_HEALTH_COLLAPSED, ...(state.healthCollapsed || {}), multiFacts: !hc.multiFacts };
          saveState();
          renderVitamins();
        });
        actions.appendChild(factsBtn);
      }

      if (!vit.isMulti) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "vit-del-btn";
        delBtn.textContent = "×";
        delBtn.title = `Remove ${vit.name}`;
        delBtn.setAttribute("aria-label", `Remove ${vit.name}`);
        delBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const isDefault = DEFAULT_VITAMINS.some((d) => d.id === vit.id);
          if (isDefault) {
            if (!Array.isArray(state.hiddenDefaultVitamins)) state.hiddenDefaultVitamins = [];
            if (!state.hiddenDefaultVitamins.includes(vit.id)) state.hiddenDefaultVitamins.push(vit.id);
          } else {
            state.customVitamins = (state.customVitamins || []).filter((c) => c.id !== vit.id);
          }
          delete state.daily.vitamins[vit.id];
          saveState();
          renderVitamins();
          renderCalcium();
          showToast(`Removed ${vit.name} from list.`);
        });
        actions.appendChild(delBtn);
      }

      row.append(chk, info, actions);
      li.appendChild(row);

      if (vit.facts && !hc.multiFacts) {
        const facts = vit.facts;
        const drawer = document.createElement("div");
        drawer.className = "vit-facts-drawer";
        drawer.innerHTML = `
          <div class="vit-facts-head">
            <span class="vit-facts-title">Supplement Facts · ${escapeHtml(facts.brand)}</span>
            <span class="vit-facts-serving">${escapeHtml(facts.serving)}</span>
          </div>
          <div class="vit-supports-row">
            ${facts.supports.map((s) => `<span class="vit-support-chip">${escapeHtml(s)}</span>`).join("")}
          </div>
          <div class="vit-facts-grid">
            ${facts.nutrients
              .map(
                (n) => `
              <div class="vit-fact-cell${n.calciumHighlight ? " is-calcium" : ""}">
                <span class="vit-fact-name">${escapeHtml(n.name)}${n.note ? ` <small>(${escapeHtml(n.note)})</small>` : ""}</span>
                <span class="vit-fact-vals"><strong>${escapeHtml(n.amount)}</strong> <em>${escapeHtml(n.dv)}</em></span>
              </div>`
              )
              .join("")}
          </div>
          <p class="vit-facts-foot">*Daily Value not established · ${escapeHtml(facts.allergenNote)}</p>
        `;
        li.appendChild(drawer);
      }

      list.appendChild(li);
    });

    if (Array.isArray(state.hiddenDefaultVitamins) && state.hiddenDefaultVitamins.length > 0) {
      const restoreRow = document.createElement("li");
      restoreRow.className = "vit-restore-row";
      const restoreBtn = document.createElement("button");
      restoreBtn.type = "button";
      restoreBtn.className = "vit-restore-btn";
      restoreBtn.textContent = `Restore ${state.hiddenDefaultVitamins.length} hidden default vitamin${state.hiddenDefaultVitamins.length === 1 ? "" : "s"}`;
      restoreBtn.addEventListener("click", () => {
        state.hiddenDefaultVitamins = [];
        saveState();
        renderVitamins();
      });
      restoreRow.appendChild(restoreBtn);
      list.appendChild(restoreRow);
    }

    updateHealthCompactSummary();
  }

  /* ---------------- Focus Studio (3 Modes) ---------------- */
  function renderFocusMode() {
    const validModes = new Set(["top3", "timer", "dump"]);
    if (!validModes.has(state.focusMode)) state.focusMode = "top3";
    document.querySelectorAll("#focusModeTabs .mini-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.focusMode === state.focusMode);
    });
    document.getElementById("focusPanelTop3")?.classList.toggle("hidden", state.focusMode !== "top3");
    document.getElementById("focusPanelTimer")?.classList.toggle("hidden", state.focusMode !== "timer");
    document.getElementById("focusPanelDump")?.classList.toggle("hidden", state.focusMode !== "dump");
  }

  function renderTop3() {
    const intent = document.getElementById("dailyIntentionInput");
    if (document.activeElement !== intent) intent.value = state.daily.intention || "";

    const list = document.getElementById("top3List");
    list.innerHTML = "";
    state.daily.top3.forEach((task, idx) => {
      const li = document.createElement("li");
      li.className = "top3-item" + (task.done ? " done" : "") + (task.primary ? " is-primary" : "");

      const chk = document.createElement("button");
      chk.type = "button";
      chk.className = "soft-check";
      chk.textContent = task.done ? "✓" : "";
      chk.addEventListener("click", () => {
        task.done = !task.done;
        saveState();
        renderTop3();
      });

      const input = document.createElement("input");
      input.type = "text";
      input.value = task.text || "";
      input.placeholder = idx === 0 ? "Priority #1 — your main anchor today" : `Priority #${idx + 1}`;
      input.addEventListener("input", () => {
        task.text = input.value;
        saveState();
      });

      const star = document.createElement("button");
      star.type = "button";
      star.className = "star-btn" + (task.primary ? " active" : "");
      star.title = "Mark as #1 must-do";
      star.textContent = task.primary ? "★" : "☆";
      star.addEventListener("click", () => {
        state.daily.top3.forEach((t, i) => (t.primary = i === idx));
        saveState();
        renderTop3();
      });

      li.append(chk, input, star);
      list.appendChild(li);
    });
  }

  function renderParking() {
    const list = document.getElementById("parkingList");
    list.innerHTML = "";
    const items = state.daily.parking || [];
    if (!items.length) {
      list.innerHTML = `<li class="focus-helper">Parking lot is empty — mind is clear.</li>`;
      return;
    }
    items.forEach((txt, idx) => {
      const li = document.createElement("li");
      li.className = "park-chip";
      li.innerHTML = `<span>${escapeHtml(txt)}</span>`;

      const promote = document.createElement("button");
      promote.type = "button";
      promote.className = "park-action";
      promote.textContent = "→ Top 3";
      promote.addEventListener("click", () => {
        const slot = state.daily.top3.findIndex((t) => !t.text.trim());
        if (slot === -1) {
          showToast("Top 3 is full — check one off first.");
          return;
        }
        state.daily.top3[slot].text = txt;
        state.daily.parking.splice(idx, 1);
        state.focusMode = "top3";
        saveState();
        renderFocusMode();
        renderTop3();
        renderParking();
      });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "park-del";
      del.textContent = "×";
      del.addEventListener("click", () => {
        state.daily.parking.splice(idx, 1);
        saveState();
        renderParking();
      });

      li.append(promote, del);
      list.appendChild(li);
    });
  }

  /* Focus Timer + Gentle Web Audio Soundscape */
  let timerTotalSec = 25 * 60;
  let timerRemainingSec = 25 * 60;
  let timerRunning = false;
  let timerInterval = null;
  let timerPhase = "Focus";
  let audioCtx = null;
  let noiseNode = null;
  let activeSound = "off";

  function stopAmbientSound() {
    if (noiseNode) {
      try {
        noiseNode.stop();
        noiseNode.disconnect();
      } catch {
        // ignore
      }
      noiseNode = null;
    }
  }

  function playAmbientSound(kind) {
    stopAmbientSound();
    activeSound = kind;
    if (kind === "off") return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const bufferSize = 2 * audioCtx.sampleRate;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);

      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (kind === "brown") {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.4;
        } else {
          // Soft rain-like filtered pink hiss
          data[i] = white * 0.35;
        }
      }

      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = kind === "brown" ? 280 : 1200;

      const gain = audioCtx.createGain();
      gain.gain.value = kind === "brown" ? 0.16 : 0.07;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
      noiseNode = src;
    } catch {
      showToast("Ambient audio blocked by browser.");
    }
  }

  function updateTimerUI() {
    const m = Math.floor(timerRemainingSec / 60);
    const s = timerRemainingSec % 60;
    document.getElementById("timerDisplay").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    document.getElementById("timerPhaseLabel").textContent = timerPhase;
    const pct = timerTotalSec > 0 ? 1 - timerRemainingSec / timerTotalSec : 0;
    document.getElementById("timerRing").style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct));
    document.getElementById("timerStartBtn").textContent = timerRunning ? "Pause" : "Start";
    const count = state.daily.focusSessions || 0;
    document.getElementById("sessionsLabel").textContent = `${count} focus session${count === 1 ? "" : "s"} completed today`;
  }

  function chimeComplete() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(528, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1.2);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 1.25);
    } catch {
      // ignore
    }
  }

  /* ---------------- Markets ---------------- */
  function renderMarkets() {
    const mk = dataRef.markets || { tickers: [], movers: [] };
    document.getElementById("marketSessionBadge").textContent = mk.session || "Market Pulse";

    const tickersWrap = document.getElementById("marketTickers");
    tickersWrap.innerHTML = "";
    (mk.tickers || []).forEach((t) => {
      const div = document.createElement("div");
      div.className = "ticker-pill";
      const cls = t.direction === "up" ? "delta-up" : t.direction === "down" ? "delta-down" : "delta-flat";
      div.innerHTML = `
        <span class="ticker-name">${escapeHtml(t.name)}</span>
        <span class="ticker-price">${escapeHtml(t.value)}</span>
        <span class="ticker-delta ${cls}">${escapeHtml(t.change)}</span>
      `;
      tickersWrap.appendChild(div);
    });

    const moversWrap = document.getElementById("marketMovers");
    moversWrap.innerHTML = "";
    (mk.movers || []).forEach((mv) => {
      const li = document.createElement("li");
      li.className = "mover-pill";
      const toneCls = mv.tone === "up" ? "delta-up" : mv.tone === "down" ? "delta-down" : "delta-flat";
      li.innerHTML = `
        <div class="mover-top">
          <span class="mover-title">${escapeHtml(mv.title)}</span>
          <span class="tiny-pill ${toneCls}">${escapeHtml(mv.tag)}</span>
        </div>
        <p class="mover-desc">${escapeHtml(mv.summary)}</p>
      `;
      moversWrap.appendChild(li);
    });

    document.getElementById("marketUpdated").textContent = mk.updatedNote || "";
  }

  /* ---------------- Bonus Wellness & Daily Rhythm ---------------- */
  function renderWellness() {
    const drops = document.getElementById("waterDrops");
    if (drops) {
      drops.innerHTML = "";
      const count = Number(state.daily.water || 0);
      const waterBadge = document.getElementById("waterCountBadge");
      if (waterBadge) waterBadge.textContent = `${count} / 8 glasses`;

      for (let i = 1; i <= 8; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "water-btn" + (i <= count ? " filled" : "");
        btn.textContent = "💧";
        btn.title = `Log ${i} glass${i > 1 ? "es" : ""}`;
        btn.addEventListener("click", () => {
          state.daily.water = i === count ? i - 1 : i;
          saveState();
          renderWellness();
        });
        drops.appendChild(btn);
      }
    }

    const hList = document.getElementById("habitsList");
    if (hList) {
      hList.innerHTML = "";
      let doneCount = 0;
      DEFAULT_HABITS.forEach((h) => {
        const done = Boolean(state.daily.habits[h.id]);
        if (done) doneCount += 1;
        const li = document.createElement("li");
        li.className = "habit-item" + (done ? " done" : "");
        li.innerHTML = `<span class="soft-check">${done ? "✓" : ""}</span><span>${escapeHtml(h.label)}</span>`;
        li.addEventListener("click", () => {
          state.daily.habits[h.id] = !done;
          saveState();
          renderWellness();
        });
        hList.appendChild(li);
      });
      const habitsBadge = document.getElementById("habitsCountBadge");
      if (habitsBadge) habitsBadge.textContent = `${doneCount} / ${DEFAULT_HABITS.length}`;
    }

    const dayIdx = new Date().getDate() % QUOTES.length;
    const qText = document.getElementById("dailyQuoteText");
    const qAuthor = document.getElementById("dailyQuoteAuthor");
    if (qText) qText.textContent = QUOTES[dayIdx].text;
    if (qAuthor) qAuthor.textContent = `— ${QUOTES[dayIdx].author}`;

    updateHealthCompactSummary();
  }

  /* ---------------- Game-Day Weather & Travel Strip (Luca Crossbar Rinks) ---------------- */
  const KNOWN_RINKS = [
    {
      key: "sheffield",
      match: /berkshire|sheffield|undermountain|01257/i,
      short: "Berkshire School · Sheffield, MA",
      lat: 42.1045,
      lon: -73.3854,
      driveMin: 72,
      miles: 55
    },
    {
      key: "pawling",
      match: /pawling|pawlin|tirrell|trinity|12564/i,
      short: "Tirrell / Trinity-Pawling · Pawling, NY",
      lat: 41.5726,
      lon: -73.6001,
      driveMin: 22,
      miles: 15
    },
    {
      key: "bridgeport",
      match: /wonderland|bridgeport|glenwood|06610/i,
      short: "Wonderland of Ice · Bridgeport, CT",
      lat: 41.2016,
      lon: -73.1782,
      driveMin: 55,
      miles: 42
    },
    {
      key: "brewster",
      match: /brewster|fields\s*ln|ice\s*pond|10509/i,
      short: "Brewster Ice Arena · Brewster, NY",
      lat: 41.4143,
      lon: -73.6194,
      driveMin: 8,
      miles: 3
    }
  ];

  const rinkWeatherCache = new Map(); // key -> { ts, data }
  const dynamicRinkGeoCache = new Map(); // rawLoc -> rinkInfo

  function isCrossbarEvent(ev) {
    if (!ev) return false;
    const cid = String(ev.calendarId || "").toLowerCase();
    const cname = String(ev.calendarName || "").toLowerCase();
    return cid.includes("crossbar") || cname.includes("crossbar") || cname.includes("luca");
  }

  function isHockeyGame(ev) {
    const t = String((ev && ev.title) || "").toLowerCase();
    if (/\b(practice|skills|clinic|tryout|dryland|meeting)\b/i.test(t)) return false;
    return /(^|\s)(@|vs\.?|versus)(\s|$)|\b(game|tournament|scrimmage|playoff|jamboree)\b/i.test(t);
  }

  function resolveKnownRink(locationStr) {
    const raw = String(locationStr || "").trim();
    if (!raw) return null;
    for (const r of KNOWN_RINKS) {
      if (r.match.test(raw)) return { ...r, raw };
    }
    if (dynamicRinkGeoCache.has(raw)) return dynamicRinkGeoCache.get(raw);
    return null;
  }

  function haversineMiles(lat1, lon1, lat2, lon2) {
    const R = 3958.8;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function resolveRinkAsync(locationStr) {
    const known = resolveKnownRink(locationStr);
    if (known) return known;
    const raw = String(locationStr || "").trim();
    if (!raw) return null;
    const cityMatch = raw.match(/([A-Za-z][A-Za-z\s.'-]{2,24})\s+(NY|CT|MA|NJ|VT|NH|PA)\b/i);
    const query = cityMatch ? `${cityMatch[1].trim()}, ${cityMatch[2].toUpperCase()}` : raw;
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`
      );
      const json = await res.json();
      if (json && json.results && json.results[0]) {
        const g = json.results[0];
        const home = state.weatherLoc || dataRef.location || { lat: 41.3973, lon: -73.6171 };
        const roadMiles = Math.max(2, Math.round(haversineMiles(home.lat, home.lon, g.latitude, g.longitude) * 1.28));
        const driveMin = Math.max(8, Math.round((roadMiles / 44) * 60));
        const info = {
          key: `dyn_${g.latitude.toFixed(2)}_${g.longitude.toFixed(2)}`,
          short: g.admin1 ? `${g.name}, ${g.admin1}` : g.name,
          lat: g.latitude,
          lon: g.longitude,
          driveMin,
          miles: roadMiles,
          raw
        };
        dynamicRinkGeoCache.set(raw, info);
        return info;
      }
    } catch (_) {}
    return { key: "unknown", short: raw, lat: null, lon: null, driveMin: 30, miles: null, raw };
  }

  async function fetchRinkForecast(rink) {
    if (!rink || rink.lat == null || rink.lon == null) return null;
    const cached = rinkWeatherCache.get(rink.key);
    if (cached && Date.now() - cached.ts < 20 * 60 * 1000) return cached.data;
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${rink.lat}&longitude=${rink.lon}` +
        `&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
        `&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=14`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      rinkWeatherCache.set(rink.key, { ts: Date.now(), data });
      return data;
    } catch {
      return null;
    }
  }

  function matchEventWeather(ev, wxData) {
    if (!wxData || !ev || !ev.start) return null;
    const startDt = new Date(ev.start);
    if (Number.isNaN(startDt.getTime())) return null;
    const y = startDt.getFullYear();
    const m = String(startDt.getMonth() + 1).padStart(2, "0");
    const d = String(startDt.getDate()).padStart(2, "0");
    const hh = String(startDt.getHours()).padStart(2, "0");
    const datePrefix = `${y}-${m}-${d}`;
    const hourKey = `${datePrefix}T${hh}:00`;

    if (wxData.hourly && Array.isArray(wxData.hourly.time)) {
      const idx = wxData.hourly.time.indexOf(hourKey);
      if (idx !== -1) {
        const code = wxData.hourly.weather_code[idx];
        const temp = Math.round(wxData.hourly.temperature_2m[idx]);
        const feels = Math.round(wxData.hourly.apparent_temperature[idx]);
        const precip = Math.round(wxData.hourly.precipitation_probability[idx] ?? 0);
        const wind = Math.round(wxData.hourly.wind_speed_10m[idx] ?? 0);
        const isDay = startDt.getHours() >= 6 && startDt.getHours() < 18 ? 1 : 0;
        const info = wmoToInfo(code, isDay);
        return { temp, feels, precip, wind, code, icon: info.icon, label: info.label };
      }
    }

    if (wxData.daily && Array.isArray(wxData.daily.time)) {
      const dIdx = wxData.daily.time.indexOf(datePrefix);
      if (dIdx !== -1) {
        const code = wxData.daily.weather_code[dIdx];
        const hi = Math.round(wxData.daily.temperature_2m_max[dIdx]);
        const lo = Math.round(wxData.daily.temperature_2m_min[dIdx]);
        const precip = Math.round(wxData.daily.precipitation_probability_max[dIdx] ?? 0);
        const info = wmoToInfo(code, 1);
        return { temp: Math.round((hi + lo) / 2), feels: lo, precip, wind: null, code, icon: info.icon, label: info.label, hi, lo };
      }
    }
    return null;
  }

  function travelAdvisory(wx) {
    if (!wx) return { extraMin: 0, tone: "ok", text: "Forecast loading…" };
    const snowCodes = [66, 67, 71, 73, 75, 77, 85, 86];
    const stormCodes = [95, 96, 99];
    const rainCodes = [51, 53, 55, 56, 57, 61, 63, 65, 80, 81, 82];
    if (snowCodes.includes(wx.code) || (wx.temp <= 33 && wx.precip >= 35)) {
      return { extraMin: 15, tone: "alert", text: "❄ Slick roads possible (+15m)" };
    }
    if (stormCodes.includes(wx.code) || (rainCodes.includes(wx.code) && wx.precip >= 45) || wx.precip >= 55) {
      return { extraMin: 10, tone: "warn", text: "🌧 Wet drive (+10m)" };
    }
    if (wx.feels <= 28 || wx.temp <= 30) {
      return { extraMin: 0, tone: "warn", text: "🧥 Cold rink — pack warm layers" };
    }
    return { extraMin: 0, tone: "ok", text: "✓ Clear drive" };
  }

  function formatDurationMin(mins) {
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }

  function getUpcomingCrossbarEvents(filterMode = "all") {
    const now = new Date();
    const cutoff = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    return (Array.isArray(dataRef.events) ? dataRef.events : [])
      .filter((ev) => {
        if (!isCrossbarEvent(ev)) return false;
        const dt = new Date(ev.start);
        if (Number.isNaN(dt.getTime()) || dt < cutoff) return false;
        if (filterMode === "games" && !isHockeyGame(ev)) return false;
        return true;
      })
      .sort((a, b) => new Date(a.start) - new Date(b.start));
  }

  function renderGameDayStrip(fetchWx = true) {
    const strip = document.getElementById("gameDayStrip");
    const cardsWrap = document.getElementById("gameDayCards");
    const summaryEl = document.getElementById("gameDaySummary");
    if (!strip || !cardsWrap) return;

    const allUpcoming = getUpcomingCrossbarEvents("all");
    const filterMode = state.gameDayFilter || "all";
    document.querySelectorAll("#gameDayFilterTabs .mini-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.gdFilter === filterMode);
    });

    if (!allUpcoming.length) {
      if (summaryEl) summaryEl.textContent = "No upcoming Crossbar games or practices on the calendar right now.";
      cardsWrap.innerHTML = `<div class="punch-empty">When Crossbar adds Luca's next game or practice, rink weather &amp; leave-by times will appear here automatically.</div>`;
      return;
    }

    const shown = getUpcomingCrossbarEvents(filterMode).slice(0, 6);
    const gamesCount = allUpcoming.filter(isHockeyGame).length;
    const practicesCount = allUpcoming.length - gamesCount;

    if (summaryEl) {
      const nextEv = shown[0] || allUpcoming[0];
      const nextRink = resolveKnownRink(nextEv.location);
      const nextDt = new Date(nextEv.start);
      const nextDay = nextDt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
      const nextTime = nextDt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      summaryEl.textContent = `${gamesCount} game${gamesCount === 1 ? "" : "s"} · ${practicesCount} practice${practicesCount === 1 ? "" : "s"} upcoming · Next: ${nextDay} ${nextTime}${nextRink ? " (" + nextRink.short.split(" · ")[1] + ")" : ""}`;
    }

    cardsWrap.innerHTML = "";
    const rinksToFetch = new Map();

    shown.forEach((ev) => {
      const isGame = isHockeyGame(ev);
      const dt = new Date(ev.start);
      const dayLbl = dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
      const timeLbl = dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      const rink = resolveKnownRink(ev.location);
      if (rink && !rinksToFetch.has(rink.key)) rinksToFetch.set(rink.key, rink);
      else if (!rink && ev.location && !rinksToFetch.has(ev.location)) rinksToFetch.set(ev.location, { rawOnly: ev.location });

      const cachedWx = rink && rinkWeatherCache.get(rink.key) ? matchEventWeather(ev, rinkWeatherCache.get(rink.key).data) : null;
      const adv = travelAdvisory(cachedWx);

      const driveMin = rink ? rink.driveMin : 25;
      const arrivalBuffer = isGame ? 60 : 25;
      const arriveDt = new Date(dt.getTime() - arrivalBuffer * 60000);
      const arriveStr = arriveDt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      const leaveDt = new Date(dt.getTime() - (driveMin + arrivalBuffer + adv.extraMin) * 60000);
      const leaveStr = leaveDt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

      const originEnc = encodeURIComponent((state.weatherLoc && state.weatherLoc.name) || "Brewster, NY");
      const destEnc = encodeURIComponent(ev.location || (rink && rink.short) || "Brewster Ice Arena");
      const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${originEnc}&destination=${destEnc}&travelmode=driving`;

      const card = document.createElement("div");
      card.className = "rink-card " + (isGame ? "is-game" : "is-practice");

      const wxHtml = cachedWx
        ? `<span class="rink-wx-main"><span>${cachedWx.icon}</span><span>${cachedWx.temp}° · ${escapeHtml(cachedWx.label)}</span></span><span class="rink-wx-detail">${cachedWx.precip}% precip${cachedWx.wind != null ? ` · ${cachedWx.wind} mph` : ""}</span>`
        : `<span class="rink-wx-main"><span>🌤️</span><span>Loading rink forecast…</span></span><span class="rink-wx-detail">${rink ? formatDurationMin(driveMin) + " drive" : ""}</span>`;

      const leaveCls = adv.tone === "alert" ? " alert" : adv.tone === "warn" ? " warn" : "";
      const noteCls = adv.tone === "alert" ? " alert" : adv.tone === "ok" ? " ok" : "";
      const earlyLabel = isGame ? "1h early" : `${arrivalBuffer}m early`;

      card.innerHTML = `
        <div class="rink-card-top">
          <span class="rink-kind-pill ${isGame ? "game" : "practice"}">${isGame ? "Game" : "Practice"}</span>
          <span class="rink-when">${escapeHtml(dayLbl)} · ${escapeHtml(timeLbl)}</span>
        </div>
        <div class="rink-event-title" title="${escapeHtml(ev.title)}">${escapeHtml(ev.title)}</div>
        <div class="rink-loc-line" title="${escapeHtml(ev.location || "")}">
          <span>📍</span>
          <span>${escapeHtml(rink ? rink.short : (ev.location || "Rink TBD"))}</span>
        </div>
        <div class="rink-wx-row">${wxHtml}</div>
        <div class="rink-travel-row">
          <span class="rink-leave-pill${leaveCls}" title="Arrive by ${escapeHtml(arriveStr)} (${earlyLabel}) · ${formatDurationMin(driveMin)} drive${adv.extraMin ? ` + ${adv.extraMin}m weather buffer` : ""}">
            🚗 Leave ${escapeHtml(leaveStr)} · ${formatDurationMin(driveMin)}
          </span>
          <a class="rink-maps-link" href="${mapsUrl}" target="_blank" rel="noopener">Maps →</a>
        </div>
        <div class="rink-alert-note${noteCls}">Arrive ${escapeHtml(arriveStr)} (${earlyLabel}) · ${escapeHtml(adv.text)}</div>
      `;
      cardsWrap.appendChild(card);
    });

    if (fetchWx && rinksToFetch.size > 0) {
      let needUpdate = false;
      const tasks = Array.from(rinksToFetch.values()).map(async (entry) => {
        const resolved = entry.rawOnly ? await resolveRinkAsync(entry.rawOnly) : entry;
        if (!resolved || resolved.lat == null) return;
        const had = rinkWeatherCache.has(resolved.key);
        const wx = await fetchRinkForecast(resolved);
        if (wx && !had) needUpdate = true;
      });
      Promise.all(tasks).then(() => {
        if (needUpdate) renderGameDayStrip(false);
      });
    }
  }

  /* ---------------- Renewals Due Soon (Live from SubTracker) ---------------- */
  function parseLocalDate(isoDate) {
    if (!isoDate) return null;
    const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function cycleShort(cycle) {
    const c = String(cycle || "monthly").toLowerCase();
    if (c === "annual" || c === "yearly") return "/yr";
    if (c === "quarterly") return "/qtr";
    if (c === "weekly") return "/wk";
    return "/mo";
  }

  function getUpcomingRenewals(windowDays = 30) {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items = [];

    (renewalsData || []).forEach((sub) => {
      if (!sub) return;
      const st = String(sub.status || "active").toLowerCase();
      if (st === "canceled" || st === "paused") return;
      const rawDate = sub.next_bill_due || sub.next_renewal || sub.free_trial_end;
      const dt = parseLocalDate(rawDate);
      if (!dt) return;
      const diffDays = Math.round((dt - todayStart) / 86400000);
      if (diffDays < -7) return;
      if (windowDays !== "all" && diffDays > Number(windowDays)) return;
      items.push({
        ...sub,
        dueDateObj: dt,
        dueDateRaw: rawDate,
        daysUntil: diffDays,
        costNum: Number(sub.cost || 0)
      });
    });

    items.sort((a, b) => a.daysUntil - b.daysUntil || b.costNum - a.costNum);
    return items;
  }

  function renderRenewals() {
    const list = document.getElementById("renewalsList");
    const pill = document.getElementById("renewalsSummaryPill");
    const updated = document.getElementById("renewalsUpdated");
    if (!list || !pill) return;

    const win = state.renewalsWindow || "30";
    document.querySelectorAll("#renewalsWindowTabs .mini-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.renWindow === win);
    });

    const upcoming = getUpcomingRenewals(win);
    const urgentCount = upcoming.filter((r) => r.daysUntil <= 7).length;
    const totalDue = upcoming.reduce((s, r) => s + r.costNum, 0);

    pill.classList.remove("urgent", "calm");
    if (upcoming.length === 0) {
      pill.classList.add("calm");
      pill.innerHTML = `<span>All clear — no renewals in this window</span><span class="renewals-total-amt">$0.00</span>`;
    } else {
      if (urgentCount > 0) pill.classList.add("urgent");
      const labelWin = win === "all" ? "scheduled" : `in next ${win}d`;
      const urgentNote = urgentCount > 0 ? ` · ${urgentCount} urgent` : "";
      pill.innerHTML = `<span>${upcoming.length} due ${labelWin}${urgentNote}</span><span class="renewals-total-amt">$${totalDue.toFixed(2)}</span>`;
    }

    list.innerHTML = "";
    if (!upcoming.length) {
      const li = document.createElement("li");
      li.className = "renewal-empty";
      li.textContent = "No upcoming bills or renewals in this timeframe.";
      list.appendChild(li);
    } else {
      upcoming.forEach((r) => {
        const li = document.createElement("li");
        const isUrgent = r.daysUntil <= 7;
        const isLater = r.daysUntil > 30;
        li.className = "renewal-item" + (isUrgent ? " due-urgent" : isLater ? " due-later" : "");

        let badgeTxt = "";
        if (r.daysUntil < 0) badgeTxt = `${Math.abs(r.daysUntil)}d overdue`;
        else if (r.daysUntil === 0) badgeTxt = "Due today";
        else if (r.daysUntil === 1) badgeTxt = "Tomorrow";
        else if (r.daysUntil <= 30) badgeTxt = `In ${r.daysUntil}d`;
        else badgeTxt = r.dueDateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });

        const dateShort = r.dueDateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const badgeCls = isUrgent ? "urgent" : isLater ? "calm" : "";
        const autoTag = r.auto_renews ? "Auto" : "Manual";

        li.innerHTML = `
          <div class="renewal-main">
            <div class="renewal-name" title="${escapeHtml(r.name)}">${escapeHtml(r.name)}</div>
            <div class="renewal-meta">
              <span class="renewal-cat">${escapeHtml(r.category || "Other")}</span>
              <span>${dateShort} · ${autoTag}</span>
            </div>
          </div>
          <div class="renewal-right">
            <span class="renewal-cost">$${r.costNum.toFixed(2)}<span class="renewal-cycle">${cycleShort(r.billing_cycle)}</span></span>
            <span class="renewal-due-badge ${badgeCls}">${escapeHtml(badgeTxt)}</span>
          </div>
        `;
        list.appendChild(li);
      });
    }

    if (updated) {
      const activeTotal = (renewalsData || []).filter((s) => s.status !== "canceled").length;
      updated.textContent = `Live from SubTracker · ${activeTotal} active subscriptions`;
    }
  }

  /* ---------------- This Week on the Homestead (SeasonKeeper Compact Tile) ---------------- */
  function renderHomestead() {
    const list = document.getElementById("homesteadList");
    const pill = document.getElementById("homesteadSummaryPill");
    const updated = document.getElementById("homesteadUpdated");
    if (!list || !pill) return;

    const win = state.homesteadWindow || "7";
    document.querySelectorAll("#homesteadWindowTabs .mini-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.homeWindow === win);
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const enriched = (homesteadData || [])
      .map((item) => {
        if (!item || !item.dueDate) return null;
        const [y, m, d] = String(item.dueDate).split("-").map(Number);
        const dt = new Date(y, (m || 1) - 1, d || 1);
        const daysUntil = Math.round((dt - today) / 86400000);
        return { ...item, dueDateObj: dt, daysUntil };
      })
      .filter(Boolean);

    const filtered = enriched
      .filter((it) => {
        if (win === "overdue") return it.daysUntil < 0;
        const maxDays = Number(win) || 7;
        return it.daysUntil <= maxDays;
      })
      .sort((a, b) => a.daysUntil - b.daysUntil);

    const overdueCount = enriched.filter((it) => it.daysUntil < 0).length;

    pill.classList.remove("urgent", "calm");
    if (!filtered.length) {
      pill.classList.add("calm");
      pill.innerHTML = `<span>Homestead all clear in this window</span><span class="renewals-total-amt">0</span>`;
    } else {
      if (overdueCount > 0) pill.classList.add("urgent");
      const label = win === "overdue" ? "overdue tasks" : `due within ${win}d`;
      const overNote = win !== "overdue" && overdueCount > 0 ? ` · ${overdueCount} overdue` : "";
      pill.innerHTML = `<span>${filtered.length} ${label}${overNote}</span><span class="renewals-total-amt">${filtered.length}</span>`;
    }

    list.innerHTML = "";
    if (!filtered.length) {
      const li = document.createElement("li");
      li.className = "renewal-empty";
      li.textContent = "No chores, garden tasks, or tractor service due in this window.";
      list.appendChild(li);
    } else {
      filtered.slice(0, 6).forEach((it) => {
        const li = document.createElement("li");
        const isUrgent = it.daysUntil <= 2;
        li.className = "renewal-item" + (isUrgent ? " due-urgent" : "");
        const badgeTxt =
          it.daysUntil < 0 ? `${Math.abs(it.daysUntil)}d overdue` :
          it.daysUntil === 0 ? "Today" :
          it.daysUntil === 1 ? "Tomorrow" :
          `In ${it.daysUntil}d`;
        const kindLabel =
          it.kind === "maintenance" ? "Machinery" :
          it.kind === "livestock" ? "Livestock" :
          it.kind === "garden" ? "Garden" : "Chore";
        const dateShort = it.dueDateObj.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        li.innerHTML = `
          <div class="renewal-main">
            <div class="renewal-name" title="${escapeHtml(it.title)}">${escapeHtml(it.title)}</div>
            <div class="renewal-meta">
              <span class="renewal-cat">${kindLabel}</span>
              <span>${escapeHtml(it.context || dateShort)}</span>
            </div>
          </div>
          <div class="renewal-right">
            <span class="renewal-due-badge ${isUrgent ? "urgent" : ""}">${escapeHtml(badgeTxt)}</span>
          </div>
        `;
        list.appendChild(li);
      });
    }

    if (updated) {
      updated.textContent = homesteadUpdatedAt
        ? `Live from SeasonKeeper · ${formatSyncTime(homesteadUpdatedAt)}`
        : "Sign in to SeasonKeeper Cloud Sync to populate";
    }
  }

  /* ---------------- Punch List (Cloud-Synced Random Notes + Priority) ---------------- */
  const PRI_RANK = { high: 0, medium: 1, low: 2 };
  const PRI_CYCLE = { high: "medium", medium: "low", low: "high" };
  const PRI_LABEL = { high: "High", medium: "Med", low: "Low" };

  function sortPunchItems(items) {
    return [...items].sort((a, b) => {
      if (Boolean(a.done) !== Boolean(b.done)) return a.done ? 1 : -1;
      const pa = PRI_RANK[a.priority] ?? 1;
      const pb = PRI_RANK[b.priority] ?? 1;
      if (pa !== pb) return pa - pb;
      if (a.due_date && b.due_date && a.due_date !== b.due_date) {
        return String(a.due_date).localeCompare(String(b.due_date));
      }
      if (a.due_date && !b.due_date) return -1;
      if (!a.due_date && b.due_date) return 1;
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
  }

  function formatPunchDue(isoDate) {
    const dt = parseLocalDate(isoDate);
    if (!dt) return null;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((dt - todayStart) / 86400000);
    const short = dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    if (diff < 0) return { text: `Overdue (${short})`, urgent: true };
    if (diff === 0) return { text: "Due today", urgent: true };
    if (diff === 1) return { text: "Due tomorrow", urgent: true };
    if (diff <= 7) return { text: `Due ${short} (${diff}d)`, urgent: true };
    return { text: `Due ${short}`, urgent: false };
  }

  function renderPunchList() {
    const list = document.getElementById("punchList");
    const updated = document.getElementById("punchUpdated");
    if (!list) return;

    const filter = state.punchFilter || "open";
    const openItems = punchListItems.filter((i) => !i.done);
    const highItems = openItems.filter((i) => i.priority === "high");
    const doneItems = punchListItems.filter((i) => i.done);

    document.querySelectorAll("#punchFilterTabs .mini-pill").forEach((b) => {
      const f = b.dataset.punchFilter;
      b.classList.toggle("active", f === filter);
      if (f === "open") b.textContent = `Open (${openItems.length})`;
      else if (f === "high") b.textContent = `High (${highItems.length})`;
      else if (f === "done") b.textContent = `Done (${doneItems.length})`;
    });

    const filtered = sortPunchItems(
      filter === "done" ? doneItems : filter === "high" ? highItems : openItems
    );

    list.innerHTML = "";
    if (!filtered.length) {
      const li = document.createElement("li");
      li.className = "punch-empty";
      li.textContent =
        filter === "done"
          ? "No completed punch list items yet."
          : filter === "high"
            ? "No high-priority items — nice!"
            : "Punch list is clear — add anything that pops into your head above.";
      list.appendChild(li);
    } else {
      filtered.forEach((item) => {
        const li = document.createElement("li");
        const pri = item.priority || "medium";
        li.className = `punch-item pri-${pri}` + (item.done ? " is-done" : "");

        const top = document.createElement("div");
        top.className = "punch-item-top";

        const chk = document.createElement("button");
        chk.type = "button";
        chk.className = "punch-check";
        chk.textContent = item.done ? "✓" : "";
        chk.title = item.done ? "Mark open" : "Mark complete";
        chk.addEventListener("click", () => togglePunchDone(item));

        const body = document.createElement("div");
        body.className = "punch-body";
        body.innerHTML = `<div class="punch-title">${escapeHtml(item.title)}</div>` +
          (item.notes ? `<div class="punch-notes">${escapeHtml(item.notes)}</div>` : "");

        const badges = document.createElement("div");
        badges.className = "punch-badges";

        const priBtn = document.createElement("button");
        priBtn.type = "button";
        priBtn.className = `pri-pill ${pri}`;
        priBtn.textContent = PRI_LABEL[pri] || "Med";
        priBtn.title = "Click to cycle priority (High → Med → Low)";
        priBtn.addEventListener("click", () => cyclePunchPriority(item));
        badges.appendChild(priBtn);

        if (item.due_date) {
          const dueInfo = formatPunchDue(item.due_date);
          if (dueInfo) {
            const dueEl = document.createElement("span");
            dueEl.className = "punch-due-pill" + (dueInfo.urgent && !item.done ? " urgent" : "");
            dueEl.textContent = dueInfo.text;
            badges.appendChild(dueEl);
          }
        }
        body.appendChild(badges);

        const acts = document.createElement("div");
        acts.className = "punch-row-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "punch-icon-btn";
        editBtn.textContent = "✎";
        editBtn.title = "Edit item or add notes";
        editBtn.addEventListener("click", () => {
          editingPunchId = editingPunchId === item.id ? null : item.id;
          renderPunchList();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "punch-icon-btn del";
        delBtn.textContent = "×";
        delBtn.title = "Delete item";
        delBtn.addEventListener("click", () => deletePunchItem(item));

        acts.append(editBtn, delBtn);
        top.append(chk, body, acts);
        li.appendChild(top);

        if (editingPunchId === item.id) {
          const form = document.createElement("form");
          form.className = "punch-edit-box";
          form.innerHTML = `
            <input type="text" name="title" value="${escapeHtml(item.title)}" placeholder="Task title" required />
            <input type="text" name="notes" value="${escapeHtml(item.notes || "")}" placeholder="Optional note (e.g. phone #, quote, details…)" />
            <div class="punch-edit-actions">
              <select name="priority">
                <option value="high"${pri === "high" ? " selected" : ""}>🔴 High</option>
                <option value="medium"${pri === "medium" ? " selected" : ""}>🟡 Med</option>
                <option value="low"${pri === "low" ? " selected" : ""}>🔵 Low</option>
              </select>
              <input type="date" name="due_date" value="${escapeHtml(item.due_date || "")}" />
              <button type="submit" class="punch-add-btn">Save</button>
              <button type="button" class="pill-btn-ghost" data-cancel-edit="1">Cancel</button>
            </div>
          `;
          form.querySelector("[data-cancel-edit]").addEventListener("click", () => {
            editingPunchId = null;
            renderPunchList();
          });
          form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            const patch = {
              title: String(fd.get("title") || "").trim(),
              notes: String(fd.get("notes") || "").trim(),
              priority: String(fd.get("priority") || "medium"),
              due_date: String(fd.get("due_date") || "").trim() || null
            };
            if (!patch.title) return;
            editingPunchId = null;
            await updatePunchItem(item, patch);
          });
          li.appendChild(form);
        }

        list.appendChild(li);
      });
    }

    if (updated) {
      updated.textContent = `${openItems.length} open · ${highItems.length} high priority · tap badge to reprioritize`;
    }
  }

  async function fetchPunchList() {
    if (!currentUser) return false;
    try {
      const { data, error } = await sb
        .from("morning_canvas_punchlist")
        .select("*")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false });
      if (error) return false;
      punchListItems = Array.isArray(data) ? data : [];
      renderPunchList();
      return true;
    } catch {
      return false;
    }
  }

  async function addPunchItem(title, priority, dueDate) {
    if (!currentUser || !title) return;
    setCloudBadge("syncing", "Saving…");
    const row = {
      user_id: currentUser.id,
      title,
      notes: "",
      priority: priority || "medium",
      due_date: dueDate || null,
      done: false
    };
    const { data, error } = await sb.from("morning_canvas_punchlist").insert(row).select().single();
    if (error) {
      showToast("Couldn't save punch list item.");
      setCloudBadge("offline", "Sync retry");
      return;
    }
    if (data) punchListItems.unshift(data);
    renderPunchList();
    setCloudBadge("ok", "Cloud synced");
    showToast(`Added "${title}" to Punch List`);
  }

  async function updatePunchItem(item, patch) {
    Object.assign(item, patch);
    renderPunchList();
    if (!currentUser) return;
    setCloudBadge("syncing", "Saving…");
    const { error } = await sb
      .from("morning_canvas_punchlist")
      .update(patch)
      .eq("id", item.id)
      .eq("user_id", currentUser.id);
    if (error) {
      setCloudBadge("offline", "Sync retry");
      await fetchPunchList();
    } else {
      setCloudBadge("ok", "Cloud synced");
    }
  }

  async function togglePunchDone(item) {
    const nextDone = !item.done;
    await updatePunchItem(item, {
      done: nextDone,
      completed_at: nextDone ? new Date().toISOString() : null
    });
    if (nextDone) showToast(`Checked off "${item.title}"!`);
  }

  async function cyclePunchPriority(item) {
    const nextPri = PRI_CYCLE[item.priority || "medium"] || "medium";
    await updatePunchItem(item, { priority: nextPri });
  }

  async function deletePunchItem(item) {
    punchListItems = punchListItems.filter((x) => x.id !== item.id);
    renderPunchList();
    if (!currentUser) return;
    setCloudBadge("syncing", "Saving…");
    const { error } = await sb
      .from("morning_canvas_punchlist")
      .delete()
      .eq("id", item.id)
      .eq("user_id", currentUser.id);
    if (error) {
      setCloudBadge("offline", "Sync retry");
      await fetchPunchList();
    } else {
      setCloudBadge("ok", "Cloud synced");
    }
  }

  /* ---------------- Cloud Fetch: State, Feed & Renewals ---------------- */
  async function pullCloudState(silent = false) {
    if (!currentUser) return;
    const base = defaultState();
    const nowKey = todayKey();

    const [{ data: stateRow, error: stErr }, { data: dailyRows }] = await Promise.all([
      sb.from("morning_canvas_state").select("*").eq("user_id", currentUser.id).maybeSingle(),
      sb.from("morning_canvas_daily").select("*").eq("user_id", currentUser.id).order("entry_date", { ascending: false }).limit(14)
    ]);

    if (stErr) {
      console.warn("Could not read cloud state:", stErr);
      return;
    }

    if (!stateRow) {
      // First time on cloud: seed cloud from current local state
      await pushCloudStateNow();
      return;
    }

    const prefs = stateRow.prefs && typeof stateRow.prefs === "object" ? stateRow.prefs : {};
    const hist = { ...(stateRow.calcium_history || {}) };
    let todayDaily = null;

    const stateRowVitamins = stateRow.daily_date === nowKey && stateRow.daily && stateRow.daily.vitamins && typeof stateRow.daily.vitamins === "object"
      ? stateRow.daily.vitamins
      : {};

    (dailyRows || []).forEach((r) => {
      if (r.entry_date) {
        if (typeof r.calcium_total_mg === "number") hist[r.entry_date] = r.calcium_total_mg;
        if (r.entry_date === nowKey) {
          todayDaily = {
            calciumCounts: r.calcium_counts || {},
            vitamins: stateRowVitamins,
            water: Number(r.water_glasses || 0),
            habits: r.habits || {},
            intention: r.intention || "",
            top3: Array.isArray(r.top3) && r.top3.length === 3 ? r.top3 : base.daily.top3,
            parking: Array.isArray(r.parking) ? r.parking : [],
            focusSessions: Number(r.focus_sessions || 0)
          };
        }
      }
    });

    const fallbackDaily = stateRow.daily_date === nowKey && stateRow.daily
      ? { ...base.daily, ...stateRow.daily, vitamins: stateRowVitamins }
      : { ...base.daily, parking: (stateRow.daily && stateRow.daily.parking) || [] };

    const merged = {
      ...base,
      ...prefs,
      customVitamins: Array.isArray(prefs.customVitamins) ? prefs.customVitamins : [],
      hiddenDefaultVitamins: Array.isArray(prefs.hiddenDefaultVitamins) ? prefs.hiddenDefaultVitamins : [],
      healthCollapsed: { ...DEFAULT_HEALTH_COLLAPSED, ...(prefs.healthCollapsed || {}) },
      calciumHistory: hist,
      dailyDate: nowKey,
      daily: todayDaily || fallbackDaily
    };

    if (!Array.isArray(merged.links) || !merged.links.length) merged.links = base.links;
    if (!merged.links.some((l) => l && (l.label === "Google Keep" || (l.url && l.url.includes("keep.google.com"))))) {
      merged.links.unshift({ label: "Google Keep", url: "https://keep.google.com/" });
    }
    if (!merged.links.some((l) => l && l.label === "StillForm")) {
      merged.links.unshift({ label: "StillForm", url: "https://douglasmcculloch-debug.github.io/stillform/" });
    }
    if (!merged.links.some((l) => l && l.label === "SeasonKeeper")) {
      merged.links.unshift({ label: "SeasonKeeper", url: "http://localhost:8790/" });
    }
    if (!merged.links.some((l) => l && l.label === "PuzzleSwap")) {
      merged.links.unshift({ label: "PuzzleSwap", url: "https://douglasmcculloch-debug.github.io/puzzleswap/" });
    }
    if (!merged.links.some((l) => l && l.label === "SubTracker")) {
      merged.links.unshift({ label: "SubTracker", url: "https://douglasmcculloch-debug.github.io/subtracker/" });
    }
    if (!merged.links.some((l) => l && l.label === "HyperEyz")) {
      merged.links.unshift({ label: "HyperEyz", url: "https://douglasmcculloch-debug.github.io/hypereyz/" });
    }
    if (!Array.isArray(merged.layoutOrder)) merged.layoutOrder = [...base.layoutOrder];
    if (!merged.layoutOrder.includes("gameday")) {
      merged.layoutOrder.unshift("gameday");
    }
    if (!merged.layoutOrder.includes("renewals")) {
      const ci = merged.layoutOrder.indexOf("calendar");
      if (ci !== -1) merged.layoutOrder.splice(ci + 1, 0, "renewals");
      else merged.layoutOrder.push("renewals");
    }
    if (!merged.layoutOrder.includes("homestead")) {
      const ri = merged.layoutOrder.indexOf("renewals");
      if (ri !== -1) merged.layoutOrder.splice(ri + 1, 0, "homestead");
      else merged.layoutOrder.push("homestead");
    }
    if (!merged.layoutOrder.includes("punchlist")) {
      const calcIdx = merged.layoutOrder.indexOf("calcium");
      if (calcIdx !== -1) merged.layoutOrder.splice(calcIdx + 1, 0, "punchlist");
      else merged.layoutOrder.push("punchlist");
    }
    const validZoneIds = new Set(ZONE_META.map((z) => z.id));
    merged.layoutOrder = merged.layoutOrder.filter((id) => validZoneIds.has(id));
    merged.hiddenZones = (merged.hiddenZones || []).filter((id) => validZoneIds.has(id));
    ZONE_META.forEach((z) => {
      if (!merged.layoutOrder.includes(z.id)) merged.layoutOrder.push(z.id);
    });
    merged.zoneSpans = { ...base.zoneSpans, ...(merged.zoneSpans || {}) };

    state = merged;
    saveState(true);
    if (!silent) {
      setCloudBadge("ok", "Cloud synced");
    }
  }

  async function fetchCloudFeed() {
    if (!currentUser) return false;
    try {
      const { data, error } = await sb
        .from("morning_canvas_feed")
        .select("*")
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (error || !data) return false;

      dataRef = {
        generatedAt: data.generated_at,
        userName: data.user_name || "Doug",
        location: data.location || { name: "Brewster, NY", lat: 41.3973, lon: -73.6171, timezone: "America/New_York" },
        weatherFallback: data.weather_fallback || null,
        calendars: Array.isArray(data.calendars) ? data.calendars : [],
        events: Array.isArray(data.events) ? data.events : [],
        emails: Array.isArray(data.emails) ? data.emails : [],
        markets: data.markets || { tickers: [], movers: [] }
      };
      renderCalendar();
      renderGameDayStrip(true);
      renderEmails();
      renderMarkets();
      updateClock();
      updateSyncFooter();
      return true;
    } catch {
      return false;
    }
  }

  async function fetchRenewals() {
    if (!currentUser) return false;
    try {
      const { data, error } = await sb
        .from("subscriptions")
        .select("id,name,service,category,cost,billing_cycle,next_bill_due,next_renewal,free_trial_end,auto_renews,status,cancel_url,login_url")
        .eq("user_id", currentUser.id);
      if (error) return false;
      renewalsData = Array.isArray(data) ? data : [];
      renderRenewals();
      return true;
    } catch {
      return false;
    }
  }

  async function fetchHomestead() {
    if (!currentUser) return false;
    try {
      const { data, error } = await sb
        .from("seasonkeeper_state")
        .select("upcoming_summary,updated_at")
        .eq("user_id", currentUser.id)
        .maybeSingle();
      if (error || !data) {
        homesteadData = [];
        renderHomestead();
        return false;
      }
      homesteadData = Array.isArray(data.upcoming_summary) ? data.upcoming_summary : [];
      homesteadUpdatedAt = data.updated_at || null;
      renderHomestead();
      return true;
    } catch {
      return false;
    }
  }

  function setupRealtimeSync() {
    if (!currentUser) return;
    if (realtimeChannel) {
      try { sb.removeChannel(realtimeChannel); } catch (_) {}
      realtimeChannel = null;
    }

    const uid = currentUser.id;
    realtimeChannel = sb
      .channel("morning-canvas-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "morning_canvas_state", filter: `user_id=eq.${uid}` }, async () => {
        if (Date.now() - lastLocalPushAt < 1800) return;
        await pullCloudState(true);
        renderAll();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "morning_canvas_daily", filter: `user_id=eq.${uid}` }, async () => {
        if (Date.now() - lastLocalPushAt < 1800) return;
        await pullCloudState(true);
        renderCalcium();
        renderVitamins();
        renderFocusMode();
        renderTop3();
        renderParking();
        renderWellness();
        renderHealthLayout();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "morning_canvas_feed", filter: `user_id=eq.${uid}` }, async () => {
        await fetchCloudFeed();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "subscriptions", filter: `user_id=eq.${uid}` }, async () => {
        await fetchRenewals();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "seasonkeeper_state", filter: `user_id=eq.${uid}` }, async () => {
        await fetchHomestead();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "morning_canvas_punchlist", filter: `user_id=eq.${uid}` }, async () => {
        await fetchPunchList();
      })
      .subscribe();
  }

  function updateSyncFooter() {
    document.getElementById("lastSyncDetail").textContent = `Feed synced: ${formatSyncTime(dataRef.generatedAt)}`;
  }

  async function refreshAll(manual = false) {
    const icon = document.querySelector("#refreshBtn .icon");
    if (icon) icon.classList.add("spinning");
    setCloudBadge("syncing", "Refreshing…");
    await Promise.all([pullCloudState(true), fetchCloudFeed(), fetchRenewals(), fetchHomestead(), fetchPunchList(), fetchLiveWeather(true)]);
    renderAll();
    countdownSec = AUTO_REFRESH_SECONDS;
    setCloudBadge("ok", "Cloud synced");
    setTimeout(() => icon && icon.classList.remove("spinning"), 650);
    if (manual) showToast("Cloud data, renewals & weather refreshed!");
  }

  /* ---------------- Helpers ---------------- */
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatSyncTime(iso) {
    if (!iso) return "Ready";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function formatRelativeDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const now = new Date();
    const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return d.toLocaleDateString("en-US", { weekday: "short" });
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function renderAll() {
    applyTheme();
    updateClock();
    renderLaunchpad();
    applyLayoutAndFilter();
    renderCalendar();
    renderGameDayStrip(true);
    renderRenewals();
    renderHomestead();
    renderPunchList();
    renderEmails();
    renderCalcium();
    renderVitamins();
    renderFocusMode();
    renderTop3();
    renderParking();
    updateTimerUI();
    renderMarkets();
    renderWellness();
    renderHealthLayout();
    if (typeof window.__syncMorningBuddy === "function") window.__syncMorningBuddy();
    updateSyncFooter();
    if (dataRef.weatherFallback) {
      const locName = (state.weatherLoc && state.weatherLoc.name) || (dataRef.location && dataRef.location.name) || "Brewster, NY";
      renderWeather(dataRef.weatherFallback, locName);
    }
  }

  /* ---------------- Bind Events ---------------- */
  function bindEvents() {
    document.getElementById("themeBtn").addEventListener("click", () => {
      state.theme = state.theme === "light" ? "dark" : "light";
      saveState();
      applyTheme();
    });

    document.getElementById("refreshBtn").addEventListener("click", () => refreshAll(true));

    // Quick search
    document.querySelectorAll(".engine-pills .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.searchEngine = btn.dataset.engine;
        document.querySelectorAll(".engine-pills .mini-pill").forEach((b) => b.classList.toggle("active", b === btn));
        saveState();
      });
    });

    document.getElementById("quickSearchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const q = document.getElementById("quickSearchInput").value.trim();
      if (!q) return;
      const urls = {
        google: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
        news: `https://news.google.com/search?q=${encodeURIComponent(q)}`,
        maps: `https://www.google.com/maps/search/${encodeURIComponent(q)}`
      };
      window.open(urls[state.searchEngine] || urls.google, "_blank", "noopener");
      document.getElementById("quickSearchInput").value = "";
    });

    // Zone filter pills
    document.querySelectorAll("#zoneFilterPills .filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeFilter = btn.dataset.filter;
        saveState();
        applyLayoutAndFilter();
      });
    });

    document.getElementById("stillformBackToCanvasBtn")?.addEventListener("click", () => {
      state.activeFilter = "all";
      saveState();
      applyLayoutAndFilter();
    });

    document.getElementById("terminalBackToCanvasBtn")?.addEventListener("click", () => {
      state.activeFilter = "all";
      saveState();
      applyLayoutAndFilter();
    });

    document.getElementById("openTerminalFromMarketsBtn")?.addEventListener("click", () => {
      state.activeFilter = "terminal";
      saveState();
      applyLayoutAndFilter();
    });

    // Weather city switcher
    document.getElementById("weatherLocBtn").addEventListener("click", () => {
      const form = document.getElementById("weatherCityForm");
      form.classList.toggle("hidden");
      if (!form.classList.contains("hidden")) document.getElementById("weatherCityInput").focus();
    });

    document.getElementById("weatherCityForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("weatherCityInput").value.trim();
      if (val) searchAndSetCity(val);
    });

    document.getElementById("weatherGpsBtn").addEventListener("click", () => {
      if (!navigator.geolocation) {
        showToast("Geolocation not supported in this browser.");
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          state.weatherLoc = {
            name: "Current Location",
            lat: pos.coords.latitude,
            lon: pos.coords.longitude
          };
          saveState();
          document.getElementById("weatherCityForm").classList.add("hidden");
          fetchLiveWeather(true);
          showToast("Weather switched to your GPS location.");
        },
        () => showToast("Location permission denied.")
      );
    });

    // Game-Day Weather & Travel Strip controls
    document.querySelectorAll("#gameDayFilterTabs .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.gameDayFilter = btn.dataset.gdFilter;
        saveState();
        renderGameDayStrip(false);
      });
    });

    const gdToggle = document.getElementById("gameDayToggleBtn");
    if (gdToggle) {
      gdToggle.addEventListener("click", () => {
        state.gameDayCollapsed = !state.gameDayCollapsed;
        saveState();
        renderGameDayStrip(false);
      });
    }

    // Punch List controls
    document.querySelectorAll("#punchFilterTabs .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.punchFilter = btn.dataset.punchFilter;
        saveState();
        renderPunchList();
      });
    });

    const punchForm = document.getElementById("punchAddForm");
    if (punchForm) {
      punchForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const titleEl = document.getElementById("punchTitleInput");
        const priEl = document.getElementById("punchPriorityInput");
        const dueEl = document.getElementById("punchDueInput");
        const title = titleEl.value.trim();
        if (!title) return;
        const pri = priEl.value || "medium";
        const due = dueEl.value || null;
        titleEl.value = "";
        dueEl.value = "";
        await addPunchItem(title, pri, due);
      });
    }

    // Renewals window filter tabs
    document.querySelectorAll("#renewalsWindowTabs .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.renewalsWindow = btn.dataset.renWindow;
        saveState();
        renderRenewals();
      });
    });

    // Homestead compact window filter tabs
    document.querySelectorAll("#homesteadWindowTabs .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.homesteadWindow = btn.dataset.homeWindow;
        saveState();
        renderHomestead();
      });
    });

    // Account menu & Change Password
    const accBtn = document.getElementById("accountMenuBtn");
    const accMenu = document.getElementById("accountMenu");
    if (accBtn && accMenu) {
      accBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        accMenu.classList.toggle("hidden");
      });
      document.addEventListener("click", (e) => {
        if (!accMenu.contains(e.target) && e.target !== accBtn) {
          accMenu.classList.add("hidden");
        }
      });
    }

    const openPwBtn = document.getElementById("openChangePwBtn");
    const pwBackdrop = document.getElementById("changePwBackdrop");
    const closePwBtn = document.getElementById("closeChangePwBtn");
    const pwForm = document.getElementById("changePwForm");
    const pwMsg = document.getElementById("changePwMsg");
    const newPwInput = document.getElementById("newPwInput");
    const newPwEye = document.getElementById("newPwEye");

    if (newPwEye && newPwInput) {
      newPwEye.addEventListener("click", () => {
        const show = newPwInput.type === "password";
        newPwInput.type = show ? "text" : "password";
        newPwEye.setAttribute("aria-label", show ? "Hide new password" : "Show new password");
      });
    }

    if (openPwBtn && pwBackdrop) {
      openPwBtn.addEventListener("click", () => {
        if (accMenu) accMenu.classList.add("hidden");
        if (pwMsg) pwMsg.classList.add("hidden");
        if (newPwInput) newPwInput.value = "";
        pwBackdrop.classList.remove("hidden");
        if (newPwInput) newPwInput.focus();
      });
    }
    if (closePwBtn && pwBackdrop) {
      closePwBtn.addEventListener("click", () => pwBackdrop.classList.add("hidden"));
      pwBackdrop.addEventListener("click", (e) => {
        if (e.target.id === "changePwBackdrop") pwBackdrop.classList.add("hidden");
      });
    }
    if (pwForm) {
      pwForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const pw = newPwInput.value;
        if (pw.length < 6) return;
        const { error } = await sb.auth.updateUser({ password: pw });
        if (error) {
          pwMsg.textContent = error.message;
          pwMsg.classList.remove("hidden", "ok");
        } else {
          pwMsg.textContent = "Password updated for both Morning Canvas and SubTracker!";
          pwMsg.classList.remove("hidden");
          pwMsg.classList.add("ok");
          setTimeout(() => pwBackdrop.classList.add("hidden"), 1300);
        }
      });
    }

    const signOutBtn = document.getElementById("signOutBtn");
    if (signOutBtn) {
      signOutBtn.addEventListener("click", async () => {
        if (accMenu) accMenu.classList.add("hidden");
        if (realtimeChannel) {
          try { sb.removeChannel(realtimeChannel); } catch (_) {}
          realtimeChannel = null;
        }
        await sb.auth.signOut();
      });
    }

    // Email filter tabs
    document.querySelectorAll("#emailTabs .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.emailTab = btn.dataset.emailTab;
        document.querySelectorAll("#emailTabs .mini-pill").forEach((b) => b.classList.toggle("active", b === btn));
        saveState();
        renderEmails();
      });
    });

    // Calcium tabs & custom add & reset
    document.querySelectorAll("#calciumTabs .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.calTab = btn.dataset.calTab;
        document.querySelectorAll("#calciumTabs .mini-pill").forEach((b) => b.classList.toggle("active", b === btn));
        renderCalcium();
      });
    });

    document.getElementById("addCalciumForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("customCalName").value.trim();
      const mg = Number(document.getElementById("customCalMg").value);
      if (!name || !mg || mg < 1) return;
      const id = `custom_${Date.now()}`;
      state.customCalcium.push({ id, name, serving: "Custom item", mg, category: "plant" });
      state.daily.calciumCounts[id] = 1;
      saveState();
      document.getElementById("customCalName").value = "";
      document.getElementById("customCalMg").value = "";
      renderCalcium();
      showToast(`Added ${name} (${mg} mg)`);
    });

    document.getElementById("resetCalciumBtn").addEventListener("click", () => {
      state.daily.calciumCounts = {};
      state.daily.vitamins = {};
      saveState();
      renderCalcium();
      renderVitamins();
      showToast("Calcium & vitamin checklist cleared for today.");
    });

    const healthReduceBtn = document.getElementById("healthReduceBtn");
    if (healthReduceBtn) {
      healthReduceBtn.addEventListener("click", () => {
        const cur = { ...DEFAULT_HEALTH_COLLAPSED, ...(state.healthCollapsed || {}) };
        cur.card = !cur.card;
        state.healthCollapsed = cur;
        saveState();
        renderHealthLayout();
      });
    }

    document.querySelectorAll("[data-health-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.healthToggle;
        if (!key) return;
        const cur = { ...DEFAULT_HEALTH_COLLAPSED, ...(state.healthCollapsed || {}) };
        cur[key] = !cur[key];
        state.healthCollapsed = cur;
        saveState();
        renderHealthLayout();
      });
    });

    const addVitForm = document.getElementById("addVitaminForm");
    if (addVitForm) {
      addVitForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const nameInput = document.getElementById("customVitName");
        const doseInput = document.getElementById("customVitDose");
        const name = nameInput.value.trim();
        const dose = doseInput.value.trim();
        if (!name) return;
        if (!Array.isArray(state.customVitamins)) state.customVitamins = [];
        state.customVitamins.push({
          id: `vit_custom_${Date.now()}`,
          name,
          dose: dose || "Daily supplement"
        });
        saveState();
        nameInput.value = "";
        doseInput.value = "";
        renderVitamins();
        showToast(`Added ${name} to your vitamin list.`);
      });
    }

    // Focus studio tabs
    document.querySelectorAll("#focusModeTabs .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.focusMode = btn.dataset.focusMode;
        saveState();
        renderFocusMode();
      });
    });

    document.getElementById("dailyIntentionInput").addEventListener("input", (e) => {
      state.daily.intention = e.target.value;
      saveState();
    });

    // Focus timer controls
    document.querySelectorAll("#timerPresets .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearInterval(timerInterval);
        timerRunning = false;
        timerTotalSec = Number(btn.dataset.minutes) * 60;
        timerRemainingSec = timerTotalSec;
        timerPhase = btn.dataset.phase;
        document.querySelectorAll("#timerPresets .mini-pill").forEach((b) => b.classList.toggle("active", b === btn));
        updateTimerUI();
      });
    });

    document.getElementById("timerStartBtn").addEventListener("click", () => {
      if (timerRunning) {
        clearInterval(timerInterval);
        timerRunning = false;
        updateTimerUI();
        return;
      }
      timerRunning = true;
      updateTimerUI();
      timerInterval = setInterval(() => {
        timerRemainingSec -= 1;
        if (timerRemainingSec <= 0) {
          clearInterval(timerInterval);
          timerRunning = false;
          timerRemainingSec = 0;
          if (timerPhase.includes("Focus") || timerPhase.includes("Deep")) {
            state.daily.focusSessions = (state.daily.focusSessions || 0) + 1;
            saveState();
          }
          chimeComplete();
          showToast(`${timerPhase} complete — take a gentle breath!`);
        }
        updateTimerUI();
      }, 1000);
    });

    document.getElementById("timerResetBtn").addEventListener("click", () => {
      clearInterval(timerInterval);
      timerRunning = false;
      timerRemainingSec = timerTotalSec;
      updateTimerUI();
    });

    document.querySelectorAll(".sound-pills .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".sound-pills .mini-pill").forEach((b) => b.classList.toggle("active", b === btn));
        playAmbientSound(btn.dataset.sound);
      });
    });

    // Parking lot
    document.getElementById("parkingForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("parkingInput");
      const val = input.value.trim();
      if (!val) return;
      state.daily.parking.unshift(val);
      input.value = "";
      saveState();
      renderParking();
    });

    // Arrange mode (drag & drop + resize directly on page)
    const arrangeBtn = document.getElementById("arrangeBtn");
    if (arrangeBtn) {
      arrangeBtn.addEventListener("click", () => setArrangeMode(!arrangeMode));
    }
    const arrangeDoneBtn = document.getElementById("arrangeDoneBtn");
    if (arrangeDoneBtn) {
      arrangeDoneBtn.addEventListener("click", () => setArrangeMode(false));
    }

    // Pill box color style swatches
    document.querySelectorAll(".card-style-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.cardStyle = btn.dataset.cardStyleBtn;
        saveState();
        applyTheme();
      });
    });

    // Layout preset buttons (Glance / 3-Col / Cozy)
    document.querySelectorAll("[data-preset-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLayoutPreset(btn.dataset.presetBtn);
        showToast(`Switched to ${btn.textContent.trim()} layout`);
      });
    });

    // Quick Glance / Cozy toggle right in the header
    const densityBtn = document.getElementById("densityToggleBtn");
    if (densityBtn) {
      densityBtn.addEventListener("click", () => {
        const next = (state.density || "glance") === "glance" ? "cozy" : "glance";
        applyLayoutPreset(next);
        showToast(next === "glance" ? "Quick-Glance side-by-side view" : "Cozy spacious view");
      });
    }

    // Background mood swatch pills
    document.querySelectorAll(".mood-swatch-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.moodBtn;
        if (m === "dark") {
          state.theme = "dark";
        } else {
          state.theme = "light";
          state.mood = m;
        }
        saveState();
        applyTheme();
      });
    });

    // Customize modal
    document.getElementById("customizeBtn").addEventListener("click", () => {
      renderCustomizeList();
      document.getElementById("customizeBackdrop").classList.remove("hidden");
    });
    document.getElementById("closeCustomizeBtn").addEventListener("click", () => {
      document.getElementById("customizeBackdrop").classList.add("hidden");
    });
    document.getElementById("customizeBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "customizeBackdrop") e.target.classList.add("hidden");
    });
    document.getElementById("resetLayoutBtn").addEventListener("click", () => {
      state.activeFilter = "all";
      state.hiddenZones = [];
      applyLayoutPreset("glance", { resetOrder: true });
      showToast("Layout restored to Quick-Glance default.");
    });

    // Add shortcut modal
    document.getElementById("addLinkBtn").addEventListener("click", () => {
      document.getElementById("linkModalBackdrop").classList.remove("hidden");
      document.getElementById("linkLabelInput").focus();
    });
    document.getElementById("closeLinkModalBtn").addEventListener("click", () => {
      document.getElementById("linkModalBackdrop").classList.add("hidden");
    });
    document.getElementById("linkModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "linkModalBackdrop") e.target.classList.add("hidden");
    });
    document.getElementById("addLinkForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const label = document.getElementById("linkLabelInput").value.trim();
      const url = document.getElementById("linkUrlInput").value.trim();
      if (!label || !url) return;
      state.links.push({ label, url });
      saveState();
      renderLaunchpad();
      document.getElementById("linkLabelInput").value = "";
      document.getElementById("linkUrlInput").value = "";
      document.getElementById("linkModalBackdrop").classList.add("hidden");
      showToast(`Shortcut "${label}" added.`);
    });
  }

  /* ---------------- Floating Animated Antigravity Buddy ---------------- */
  function initFloatingBuddy() {
    const dock = document.getElementById("floatingBuddyDock");
    const stageBtn = document.getElementById("buddyStageBtn");
    const canvas = document.getElementById("buddyCanvas");
    const popover = document.getElementById("buddyPopover");
    const speechEl = document.getElementById("buddySpeech");
    const statusDot = document.getElementById("buddyStatusDot");
    const soundBtn = document.getElementById("buddySoundBtn");
    const closeBtn = document.getElementById("buddyCloseBtn");
    const restoreBtn = document.getElementById("buddyRestoreBtn");
    const actionBtns = Array.from(document.querySelectorAll("[data-buddy-action]"));
    if (!dock || !canvas || !stageBtn) return;

    const BUDDY_KEY = "morningCanvas.buddy.v1";
    const ctx = canvas.getContext("2d");
    const sizeBtns = Array.from(document.querySelectorAll("[data-buddy-size]"));
    const shellBtns = Array.from(document.querySelectorAll("[data-buddy-shell]"));
    const customColorInput = document.getElementById("buddyCustomColor");

    const BUDDY_SIZES = { s: 68, m: 96, l: 128, xl: 160 };
    const SHELL_PRESETS = {
      pearl: { top: "#ffffff", bottom: "#d7e3f0", rim: "#b4c5d8" },
      cobalt: { top: "#3b82f6", bottom: "#1e3a8a", rim: "#93c5fd" },
      emerald: { top: "#34d399", bottom: "#065f46", rim: "#6ee7b7" },
      crimson: { top: "#ef4444", bottom: "#7f1d1d", rim: "#fca5a5" },
      amber: { top: "#fbbf24", bottom: "#92400e", rim: "#fde68a" },
      midnight: { top: "#334155", bottom: "#090f1d", rim: "#64748b" }
    };

    function shadeHex(hex, factor) {
      const m = String(hex || "").replace("#", "");
      if (m.length !== 6) return "#1e293b";
      const r = Math.max(0, Math.min(255, Math.round(parseInt(m.slice(0, 2), 16) * factor)));
      const g = Math.max(0, Math.min(255, Math.round(parseInt(m.slice(2, 4), 16) * factor)));
      const b = Math.max(0, Math.min(255, Math.round(parseInt(m.slice(4, 6), 16) * factor)));
      return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    }

    function tintHex(hex, mix = 0.45) {
      const m = String(hex || "").replace("#", "");
      if (m.length !== 6) return "#94a3b8";
      const r = Math.min(255, Math.round(parseInt(m.slice(0, 2), 16) * (1 - mix) + 255 * mix));
      const g = Math.min(255, Math.round(parseInt(m.slice(2, 4), 16) * (1 - mix) + 255 * mix));
      const b = Math.min(255, Math.round(parseInt(m.slice(4, 6), 16) * (1 - mix) + 255 * mix));
      return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    }

    let buddyPrefs = { sound: true, minimized: false, mood: "wave", left: null, top: null, size: "m", shell: "auto", customColor: "#2563eb", hat: "none" };
    try {
      const saved = JSON.parse(localStorage.getItem(BUDDY_KEY) || "null");
      if (saved && typeof saved === "object") buddyPrefs = { ...buddyPrefs, ...saved };
    } catch (_) {}
    if (state.buddy && typeof state.buddy === "object") {
      buddyPrefs.size = state.buddy.size || buddyPrefs.size;
      buddyPrefs.shell = state.buddy.shell || buddyPrefs.shell;
      buddyPrefs.customColor = state.buddy.customColor || buddyPrefs.customColor;
      buddyPrefs.hat = state.buddy.hat || buddyPrefs.hat;
    }

    function saveBuddyPrefs(syncCloud = false) {
      try { localStorage.setItem(BUDDY_KEY, JSON.stringify(buddyPrefs)); } catch (_) {}
      if (syncCloud) {
        state.buddy = { size: buddyPrefs.size, shell: buddyPrefs.shell, customColor: buddyPrefs.customColor, hat: buddyPrefs.hat };
        saveState();
      }
    }

    // Apply saved custom screen position if dragged previously
    function applySavedPos() {
      const px = BUDDY_SIZES[buddyPrefs.size] || 96;
      if (typeof buddyPrefs.left === "number" && typeof buddyPrefs.top === "number") {
        const maxLeft = Math.max(8, window.innerWidth - px - 8);
        const maxTop = Math.max(8, window.innerHeight - px - 8);
        dock.style.left = Math.min(Math.max(8, buddyPrefs.left), maxLeft) + "px";
        dock.style.top = Math.min(Math.max(8, buddyPrefs.top), maxTop) + "px";
        dock.style.right = "auto";
        dock.style.bottom = "auto";
      } else {
        dock.style.left = "";
        dock.style.top = "";
        dock.style.right = "";
        dock.style.bottom = "";
      }
    }
    applySavedPos();
    window.addEventListener("resize", applySavedPos);

    function applyMinimized() {
      const min = Boolean(buddyPrefs.minimized);
      stageBtn.classList.toggle("hidden", min);
      restoreBtn.classList.toggle("hidden", !min);
      if (min) popover.classList.add("hidden");
    }
    applyMinimized();

    // Theme palette synced with Morning Canvas CSS tokens + shell customization
    const pal = {};
    function applyShellColors() {
      const sh = buddyPrefs.shell || "auto";
      if (sh === "custom" && buddyPrefs.customColor) {
        pal.shellTop = buddyPrefs.customColor;
        pal.shellBottom = shadeHex(buddyPrefs.customColor, 0.56);
        pal.shellRim = tintHex(buddyPrefs.customColor, 0.42);
      } else if (SHELL_PRESETS[sh]) {
        pal.shellTop = SHELL_PRESETS[sh].top;
        pal.shellBottom = SHELL_PRESETS[sh].bottom;
        pal.shellRim = SHELL_PRESETS[sh].rim;
      } else {
        pal.shellTop = pal.isDark ? "#223043" : "#ffffff";
        pal.shellBottom = pal.isDark ? "#131c29" : "#dce6f2";
        pal.shellRim = pal.isDark ? "#3b4d66" : "#b8c7d9";
      }
      shellBtns.forEach((b) => b.classList.toggle("active", b.dataset.buddyShell === sh));
      if (customColorInput && buddyPrefs.customColor) {
        customColorInput.value = buddyPrefs.customColor;
        customColorInput.style.boxShadow = sh === "custom" ? "0 0 0 2px var(--surface-solid), 0 0 0 4px var(--sky)" : "";
      }
    }

    function syncBuddyPalette() {
      const s = getComputedStyle(document.documentElement);
      const get = (k, fb) => s.getPropertyValue(k).trim() || fb;
      const isDark = document.documentElement.getAttribute("data-theme") === "dark";
      pal.isDark = isDark;
      pal.sky = get("--sky", isDark ? "#60a5fa" : "#155ea8");
      pal.sage = get("--sage", isDark ? "#34d399" : "#0f7a53");
      pal.teal = get("--teal", isDark ? "#2dd4bf" : "#0b6e78");
      pal.amber = get("--amber", isDark ? "#f59e0b" : "#a85a08");
      pal.peach = get("--peach", isDark ? "#fb923c" : "#c25115");
      pal.muted = get("--text-muted", "#64748b");
      pal.visor = isDark ? "#070c16" : "#0f172a";
      applyShellColors();
    }
    syncBuddyPalette();
    new MutationObserver(syncBuddyPalette).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-mood", "data-card-style"]
    });

    // Optional gentle Web Audio chimes (fires only on user gesture)
    let audioCtx = null;
    function chime(notes, type = "sine", vol = 0.045) {
      if (!buddyPrefs.sound) return;
      try {
        if (!audioCtx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          audioCtx = new Ctx();
        }
        if (audioCtx.state === "suspended") audioCtx.resume();
        const now = audioCtx.currentTime;
        notes.forEach(([freq, delay, dur]) => {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now + delay);
          gain.gain.setValueAtTime(0.0001, now + delay);
          gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start(now + delay);
          osc.stop(now + delay + dur + 0.02);
        });
      } catch (_) {}
    }

    function updateSoundBtn() {
      soundBtn.textContent = buddyPrefs.sound ? "Sound: On" : "Muted";
    }
    updateSoundBtn();
    soundBtn.addEventListener("click", () => {
      buddyPrefs.sound = !buddyPrefs.sound;
      saveBuddyPrefs();
      updateSoundBtn();
      if (buddyPrefs.sound) chime([[523.25, 0, 0.09], [659.25, 0.07, 0.12]], "triangle", 0.045);
    });

    // Live dashboard briefing builder
    let briefIdx = 0;
    function buildBriefingLine() {
      const name = dataRef.userName || "Doug";
      const calTotal = computeCalciumTotal();
      const calPct = Math.round((calTotal / CALCIUM_GOAL) * 100);
      const vitStats = getVitaminStats();
      const events = Array.isArray(dataRef.events) ? dataRef.events : [];
      const tKey = todayKey();
      const todayEvs = events.filter((e) => eventDateKey(e) === tKey);
      const emails = Array.isArray(dataRef.emails) ? dataRef.emails : [];
      const unreadCount = emails.filter((e) => e.unread).length;
      const doneTop3 = (state.daily.top3 || []).filter((t) => t.text && t.done).length;
      const totalTop3 = (state.daily.top3 || []).filter((t) => t.text).length;

      const nextRenewal = getUpcomingRenewals(30)[0];
      const nextRinkEv = getUpcomingCrossbarEvents("all")[0];
      const nextRinkInfo = nextRinkEv ? resolveKnownRink(nextRinkEv.location) : null;
      const nextRinkStr = (() => {
        if (!nextRinkEv) return null;
        const dt = new Date(nextRinkEv.start);
        const isG = isHockeyGame(nextRinkEv);
        const driveM = nextRinkInfo ? nextRinkInfo.driveMin : 25;
        const leaveDt = new Date(dt.getTime() - (driveM + (isG ? 60 : 25)) * 60000);
        const dayStr = dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
        const leaveStr = leaveDt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
        return `Hockey heads-up: ${nextRinkEv.title} on ${dayStr} (${nextRinkInfo ? nextRinkInfo.short : "rink"}) — plan to leave by ${leaveStr}.`;
      })();

      const openPunch = sortPunchItems(punchListItems.filter((i) => !i.done));
      const highPunchCount = openPunch.filter((i) => i.priority === "high").length;
      const punchLine = openPunch.length > 0
        ? `Punch List: ${openPunch.length} open item${openPunch.length === 1 ? "" : "s"}${highPunchCount ? ` (${highPunchCount} high priority)` : ""} — top item: "${openPunch[0].title}"${openPunch[0].due_date ? ` (due ${openPunch[0].due_date})` : ""}.`
        : null;

      const lines = [
        todayEvs.length > 0
          ? `Calendar glance: ${todayEvs.length} event${todayEvs.length === 1 ? "" : "s"} today — next up is "${todayEvs[0].title}".`
          : `Calendar is wide open today (${events.length} upcoming across all calendars).`,
        ...(nextRinkStr ? [nextRinkStr] : []),
        ...(punchLine ? [punchLine] : []),
        nextRenewal
          ? `Renewal heads-up: ${nextRenewal.name} ($${nextRenewal.costNum.toFixed(2)}) is due ${nextRenewal.daysUntil <= 0 ? "today" : nextRenewal.daysUntil === 1 ? "tomorrow" : "in " + nextRenewal.daysUntil + " days"}.`
          : `Renewals look quiet — nothing due in the next 30 days.`,
        calTotal >= CALCIUM_GOAL
          ? `Daily Health win: ${calTotal.toLocaleString()} mg calcium (${vitStats.taken}/${vitStats.total} vitamins · ${state.daily.water || 0}/8 water)! Way to go, ${name}.`
          : `Daily Health check: ${calTotal.toLocaleString()} / ${CALCIUM_GOAL.toLocaleString()} mg Ca (${calPct}%) · Vitamins: ${vitStats.taken}/${vitStats.total} · Water: ${state.daily.water || 0}/8.`,
        emails.length > 0
          ? `Inbox pulse: ${unreadCount} unread out of ${emails.length} recent emails. Top subject: "${emails[0].subject}".`
          : `Inbox looks calm and caught up right now.`,
        totalTop3 > 0
          ? `Focus check: ${doneTop3} of ${totalTop3} Top-3 priorities checked off today.`
          : `Tip: Drop up to 3 priorities into Focus Studio, or drag me anywhere on the screen!`
      ];
      const msg = lines[briefIdx % lines.length];
      briefIdx += 1;
      return msg;
    }

    // Canvas animation state
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let size = BUDDY_SIZES[buddyPrefs.size] || 96;
    function applyBuddySize(szKey, bounce = false) {
      const key = BUDDY_SIZES[szKey] ? szKey : "m";
      buddyPrefs.size = key;
      const px = BUDDY_SIZES[key];
      stageBtn.style.setProperty("--buddy-size", px + "px");
      size = px;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      sizeBtns.forEach((b) => b.classList.toggle("active", b.dataset.buddySize === key));
      applySavedPos();
      if (bounce) {
        bot.vScaleX += 0.24;
        bot.vScaleY -= 0.2;
        spawnParticles(10, [pal.sky, pal.sage, pal.amber], 0.9);
        chime([[523.25, 0, 0.07], [659.25, 0.05, 0.1]], "triangle", 0.04);
      }
    }
    function resizeCanvas() {
      applyBuddySize(buddyPrefs.size, false);
    }
    window.addEventListener("resize", resizeCanvas);

    const buddyStyleToggleBtn = document.getElementById("buddyStyleToggleBtn");
    const buddyCustomBlock = document.getElementById("buddyCustomBlock");
    if (buddyStyleToggleBtn && buddyCustomBlock) {
      buddyStyleToggleBtn.addEventListener("click", () => {
        const isHidden = buddyCustomBlock.classList.toggle("hidden");
        buddyStyleToggleBtn.setAttribute("aria-expanded", String(!isHidden));
      });
    }

    const hatBtns = dock.querySelectorAll("[data-buddy-hat]");
    function syncHatBtns() {
      const h = buddyPrefs.hat || "none";
      hatBtns.forEach((b) => b.classList.toggle("active", b.dataset.buddyHat === h));
    }
    syncHatBtns();
    hatBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        buddyPrefs.hat = btn.dataset.buddyHat || "none";
        syncHatBtns();
        saveBuddyPrefs(true);
        bot.vScaleX += 0.22;
        bot.vScaleY -= 0.18;
        bot.happyTimer = 1.2;
        spawnParticles(10, [pal.sky, pal.amber, pal.sage], 0.9);
        chime([[659.25, 0, 0.07], [880, 0.05, 0.1]], "triangle", 0.04);
      });
    });

    sizeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyBuddySize(btn.dataset.buddySize, true);
        saveBuddyPrefs(true);
      });
    });

    shellBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        buddyPrefs.shell = btn.dataset.buddyShell;
        applyShellColors();
        saveBuddyPrefs(true);
        bot.vScaleX += 0.2;
        bot.vScaleY -= 0.18;
        spawnParticles(12, [pal.shellTop, pal.sky, pal.amber], 0.95);
        chime([[587.33, 0, 0.07], [783.99, 0.05, 0.11]], "sine", 0.04);
      });
    });

    if (customColorInput) {
      customColorInput.addEventListener("input", () => {
        buddyPrefs.shell = "custom";
        buddyPrefs.customColor = customColorInput.value;
        applyShellColors();
      });
      customColorInput.addEventListener("change", () => {
        buddyPrefs.shell = "custom";
        buddyPrefs.customColor = customColorInput.value;
        applyShellColors();
        saveBuddyPrefs(true);
        bot.vScaleX += 0.2;
        bot.vScaleY -= 0.18;
        spawnParticles(12, [pal.shellTop, pal.sky], 0.95);
      });
    }

    // Expose live refresh hook so cloud sync updates buddy appearance across devices
    window.__syncMorningBuddy = () => {
      if (state.buddy && typeof state.buddy === "object") {
        if (state.buddy.size) buddyPrefs.size = state.buddy.size;
        if (state.buddy.shell) buddyPrefs.shell = state.buddy.shell;
        if (state.buddy.customColor) buddyPrefs.customColor = state.buddy.customColor;
        if (state.buddy.hat) buddyPrefs.hat = state.buddy.hat;
        applyBuddySize(buddyPrefs.size, false);
        applyShellColors();
        syncHatBtns();
      }
    };
    applyBuddySize(buddyPrefs.size, false);

    const mouse = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5, active: false };
    window.addEventListener("pointermove", (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    });

    const bot = {
      time: 0,
      scaleX: 1,
      scaleY: 1,
      vScaleX: 0,
      vScaleY: 0,
      eyeX: 0,
      eyeY: 0,
      tilt: 0,
      blink: 0,
      nextBlink: 2.5,
      happyTimer: 0,
      orbitAngle: 0,
      wavePhase: 0,
      spinAngle: 0,
      spinVel: 0,
      boops: 0
    };
    const particles = [];
    const zzz = [];

    function accentForMood(m) {
      if (m === "celebrate") return pal.sage;
      if (m === "sleepy") return pal.teal;
      if (m === "brief") return pal.amber;
      return pal.sky;
    }

    function spawnParticles(count, colors, speed = 1) {
      const cx = size * 0.5;
      const cy = size * 0.48;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const sp = (1.1 + Math.random() * 2.1) * speed;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 0.5,
          size: 2.2 + Math.random() * 2.6,
          life: 1,
          decay: 0.022 + Math.random() * 0.02,
          color: colors[i % colors.length]
        });
      }
    }

    function setMood(m, customLine) {
      buddyPrefs.mood = m;
      saveBuddyPrefs();
      actionBtns.forEach((b) => {
        const act = b.dataset.buddyAction;
        b.classList.toggle("active", act === m);
      });
      statusDot.style.background = accentForMood(m);
      bot.vScaleX += 0.18;
      bot.vScaleY -= 0.16;

      if (customLine) {
        speechEl.textContent = customLine;
      } else if (m === "brief") {
        speechEl.textContent = buildBriefingLine();
        bot.happyTimer = 1.0;
        spawnParticles(10, [pal.amber, pal.sky, pal.sage], 0.9);
        chime([[523.25, 0, 0.08], [659.25, 0.06, 0.11]], "sine", 0.04);
      } else if (m === "celebrate") {
        speechEl.textContent = "Woohoo! Confetti deployed — you're crushing it today, Doug!";
        bot.happyTimer = 2.6;
        bot.spinVel = 0.28;
        spawnParticles(22, [pal.sky, pal.sage, pal.amber, pal.peach, pal.teal], 1.25);
        chime([[523.25, 0, 0.09], [659.25, 0.06, 0.09], [783.99, 0.12, 0.12], [1046.5, 0.19, 0.18]], "triangle", 0.045);
      } else if (m === "sleepy") {
        speechEl.textContent = "Hovering quietly in the corner. Tap me anytime you want a check-in.";
        chime([[392, 0, 0.14], [329.63, 0.12, 0.18]], "sine", 0.03);
      } else {
        speechEl.textContent = "Hey Doug! Click 'Brief Me' for a live roundup, or drag me anywhere on screen.";
        bot.happyTimer = 1.2;
        chime([[440, 0, 0.08], [587.33, 0.07, 0.12]], "sine", 0.04);
      }
    }

    // ==================== FUN PLAYGROUND: PARTY SWARM, FETCH, SNACKS, FLING & CHAOS ====================
    let playground = document.getElementById("buddyPlayground");
    if (!playground) {
      playground = document.createElement("div");
      playground.id = "buddyPlayground";
      playground.className = "buddy-playground";
      document.body.appendChild(playground);
    }

    const partyBtn = document.getElementById("buddyPartyBtn");
    const chaosBtn = document.getElementById("buddyChaosBtn");
    const stopAllBtn = document.getElementById("buddyStopAllBtn");

    // Stationary floating "Stop Buddy" pill whenever Chaos, Party, Fetch, or Notes are active
    let floatingStopBtn = document.getElementById("buddyFloatingStopBtn");
    if (!floatingStopBtn) {
      floatingStopBtn = document.createElement("button");
      floatingStopBtn.id = "buddyFloatingStopBtn";
      floatingStopBtn.type = "button";
      floatingStopBtn.className = "buddy-stop-floating hidden";
      floatingStopBtn.textContent = "Stop Buddy Activity";
      document.body.appendChild(floatingStopBtn);
    }

    let buddyHovered = false;
    dock.addEventListener("pointerenter", () => { buddyHovered = true; });
    dock.addEventListener("pointerleave", () => { buddyHovered = false; });

    function updateFloatingStopVisibility() {
      const hasNotes = playground.querySelectorAll(".buddy-meme-note").length > 0;
      const busy = chaosActive || swarmBots.length > 0 || Boolean(activeToy) || fling.active || hasNotes;
      floatingStopBtn.classList.toggle("hidden", !busy);
    }

    function stopAllBuddyActivity(announce = true) {
      fling.active = false;
      clearToy();
      stopPartyMode();
      chaosActive = false;
      if (chaosBtn) {
        chaosBtn.classList.remove("active");
        chaosBtn.textContent = "Chaos: Off";
      }
      playground.querySelectorAll(".buddy-meme-note, .buddy-footprint").forEach((n) => n.remove());
      saveBuddyPrefs();
      updateFloatingStopVisibility();
      if (announce) {
        speechEl.textContent = "All paused and tidied up!";
        showToast("Buddy stopped and cleared.");
      }
    }

    floatingStopBtn.addEventListener("click", () => stopAllBuddyActivity(true));
    if (stopAllBtn) stopAllBtn.addEventListener("click", () => stopAllBuddyActivity(true));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !floatingStopBtn.classList.contains("hidden")) {
        stopAllBuddyActivity(true);
      }
    });

    function getDockXY() {
      const r = dock.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width || size, h: r.height || size };
    }
    function setDockXY(x, y) {
      const w = dock.offsetWidth || size;
      const h = dock.offsetHeight || size;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(8, window.innerHeight - h - 8);
      const nx = Math.min(Math.max(8, x), maxX);
      const ny = Math.min(Math.max(8, y), maxY);
      dock.style.left = nx + "px";
      dock.style.top = ny + "px";
      dock.style.right = "auto";
      dock.style.bottom = "auto";
      buddyPrefs.left = Math.round(nx);
      buddyPrefs.top = Math.round(ny);
      return { x: nx, y: ny, hitX: x <= 8 || x >= maxX, hitY: y <= 8 || y >= maxY };
    }

    // 1. Fling / Toss Physics
    const fling = { active: false, vx: 0, vy: 0 };

    // 2. Fetch Ball & Snack Chasing
    let activeToy = null; // { type: 'ball'|'snack', el, x, y, vx, vy, returnHome: false, origX, origY }
    function clearToy() {
      if (activeToy && activeToy.el) activeToy.el.remove();
      activeToy = null;
    }

    function launchFetchBall() {
      clearToy();
      popover.classList.add("hidden");
      const pos = getDockXY();
      const el = document.createElement("div");
      el.className = "buddy-toy-ball";
      playground.appendChild(el);
      const dirX = pos.x > window.innerWidth * 0.5 ? -1 : 1;
      activeToy = {
        type: "ball",
        el,
        x: pos.x + pos.w * 0.5,
        y: pos.y + pos.h * 0.35,
        vx: dirX * (7.5 + Math.random() * 4.5),
        vy: -(8 + Math.random() * 4),
        caught: false,
        origX: pos.x,
        origY: pos.y,
        age: 0
      };
      chime([[523.25, 0, 0.06], [783.99, 0.05, 0.09]], "sine", 0.045);
      speechEl.textContent = "Ooh, ball!! Going to get it!";
      updateFloatingStopVisibility();
    }

    function dropSnack() {
      clearToy();
      popover.classList.add("hidden");
      const pos = getDockXY();
      const el = document.createElement("div");
      el.className = "buddy-toy-snack";
      playground.appendChild(el);
      const tx = 80 + Math.random() * Math.max(120, window.innerWidth - 180);
      const ty = 110 + Math.random() * Math.max(120, window.innerHeight - 220);
      el.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px)`;
      activeToy = {
        type: "snack",
        el,
        x: tx,
        y: ty,
        vx: 0,
        vy: 0,
        caught: false,
        origX: pos.x,
        origY: pos.y,
        age: 0
      };
      chime([[659.25, 0, 0.07], [880, 0.06, 0.1]], "triangle", 0.045);
      speechEl.textContent = "SNACK DETECTED! Zooming over!";
      updateFloatingStopVisibility();
    }

    // 3. Party / Swarm Mode (4 bouncing mini buddies that chat with each other!)
    let swarmBots = [];
    let swarmTimer = null;
    const SWARM_LINES = ["Hey!", "Weee!", "Bounce!", "Coffee?", "Nice hat!", "Party!", "Hi Doug!", "Zoom!"];
    const SWARM_COLORS = ["#155ea8", "#0f7a53", "#c25115", "#1e3a5f", "#b45309", "#0f766e"];

    function buildMiniBuddySvg(color) {
      return `<svg viewBox="0 0 64 64" width="56" height="56" fill="none">
        <line x1="32" y1="12" x2="32" y2="5" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="32" cy="4" r="3" fill="${color}"/>
        <rect x="12" y="13" width="40" height="37" rx="16" fill="${color}" stroke="#ffffff" stroke-width="2"/>
        <rect x="18" y="21" width="28" height="20" rx="8" fill="#0f172a"/>
        <circle cx="26" cy="30" r="3" fill="#38bdf8"/>
        <circle cx="38" cy="30" r="3" fill="#38bdf8"/>
        <path d="M28 36 Q32 40 36 36" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    }

    function stopPartyMode() {
      swarmBots.forEach((b) => b.el.remove());
      swarmBots = [];
      if (swarmTimer) { clearTimeout(swarmTimer); swarmTimer = null; }
      if (partyBtn) {
        partyBtn.classList.remove("active");
        partyBtn.textContent = "Party Swarm";
      }
      updateFloatingStopVisibility();
    }

    function startPartyMode() {
      if (swarmBots.length) {
        stopPartyMode();
        speechEl.textContent = "Party wrapped up! Back to peaceful orbiting.";
        return;
      }
      popover.classList.add("hidden");
      if (partyBtn) {
        partyBtn.classList.add("active");
        partyBtn.textContent = "End Party";
      }
      const pos = getDockXY();
      for (let i = 0; i < 4; i++) {
        const el = document.createElement("div");
        el.className = "buddy-swarm-bot";
        const col = SWARM_COLORS[(i + Math.floor(Math.random() * SWARM_COLORS.length)) % SWARM_COLORS.length];
        el.innerHTML = buildMiniBuddySvg(col) + `<div class="buddy-swarm-chat hidden"></div>`;
        playground.appendChild(el);
        const angle = (Math.PI * 2 * i) / 4 + 0.4;
        swarmBots.push({
          el,
          chatEl: el.querySelector(".buddy-swarm-chat"),
          x: pos.x + 12,
          y: pos.y + 12,
          vx: Math.cos(angle) * (3.6 + Math.random() * 2.4),
          vy: Math.sin(angle) * (3.6 + Math.random() * 2.4) - 2,
          chatCooldown: 1 + Math.random() * 2.5,
          chatTimer: 0
        });
      }
      setMood("celebrate", "PARTY SWARM ACTIVATED! Watch the mini buddies bounce & chat!");
      updateFloatingStopVisibility();
      swarmTimer = setTimeout(() => {
        stopPartyMode();
      }, 20000);
    }

    // 4. Harmless Chaos Mode (cursor chasing, fading footprints & silly meme sticky notes!)
    let chaosActive = false;
    let chaosNextAction = 2.0;
    let chaosStepDist = 0;
    let chaosModePhase = "wander"; // 'wander' | 'stalk'
    let chaosTarget = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
    const CHAOS_MEMES = [
      "I reorganized your desktop. (Just kidding.)",
      "Hydration check! Take a sip of water.",
      "This dashboard is 10/10. Would bounce again.",
      "Vibe check complete: Immaculate.",
      "Don't mind me, just tracking footprints.",
      "Who needs coffee when you have a floating robot?"
    ];

    function dropFootprint(x, y) {
      const fp = document.createElement("div");
      fp.className = "buddy-footprint";
      fp.style.left = Math.round(x) + "px";
      fp.style.top = Math.round(y) + "px";
      playground.appendChild(fp);
      requestAnimationFrame(() => fp.classList.add("fade"));
      setTimeout(() => fp.remove(), 4300);
    }

    function spawnChaosMeme() {
      if (playground.querySelectorAll(".buddy-meme-note").length >= 2) return;
      const note = document.createElement("div");
      note.className = "buddy-meme-note";
      const fromRight = Math.random() > 0.5;
      const topPx = 110 + Math.random() * Math.max(120, window.innerHeight - 280);
      note.style.top = Math.round(topPx) + "px";
      if (fromRight) {
        note.style.right = "22px";
        note.style.transform = "translateX(260px) rotate(2deg)";
      } else {
        note.style.left = "22px";
        note.style.transform = "translateX(-260px) rotate(-2deg)";
      }
      const text = CHAOS_MEMES[Math.floor(Math.random() * CHAOS_MEMES.length)];
      note.title = "Click anywhere on note to close";
      note.innerHTML = `
        <div class="buddy-meme-head">
          <span>Buddy Note · Click to close</span>
          <button type="button" class="buddy-meme-close" aria-label="Dismiss">&times;</button>
        </div>
        <p class="buddy-meme-body">${text}</p>
      `;
      const dismissNote = () => {
        note.remove();
        updateFloatingStopVisibility();
      };
      note.addEventListener("click", dismissNote);
      note.querySelector(".buddy-meme-close").addEventListener("click", (e) => {
        e.stopPropagation();
        dismissNote();
      });
      playground.appendChild(note);
      updateFloatingStopVisibility();
      requestAnimationFrame(() => {
        note.style.transform = fromRight ? "translateX(0) rotate(1.2deg)" : "translateX(0) rotate(-1.2deg)";
      });
      chime([[587.33, 0, 0.06], [783.99, 0.05, 0.08]], "sine", 0.035);
      setTimeout(() => {
        if (!note.isConnected) return;
        note.style.opacity = "0";
        setTimeout(() => dismissNote(), 350);
      }, 9500);
    }

    function setChaos(on) {
      chaosActive = Boolean(on);
      if (chaosBtn) {
        chaosBtn.classList.toggle("active", chaosActive);
        chaosBtn.textContent = chaosActive ? "Chaos: On" : "Chaos: Off";
      }
      if (!chaosActive) {
        playground.querySelectorAll(".buddy-meme-note, .buddy-footprint").forEach((n) => n.remove());
        speechEl.textContent = "Chaos mode off! Back to being a polite little assistant.";
      } else {
        popover.classList.add("hidden");
        chaosNextAction = 2.0;
        chaosModePhase = "stalk";
        showToast("Chaos Mode ON — click 'Stop Buddy Activity' at the bottom or press Esc anytime.");
        chime([[523.25, 0, 0.07], [659.25, 0.06, 0.07], [783.99, 0.12, 0.1]], "triangle", 0.045);
      }
      updateFloatingStopVisibility();
    }

    // Wire popover buttons
    actionBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.buddyAction;
        if (act === "tuck") {
          stopPartyMode();
          setChaos(false);
          clearToy();
          buddyPrefs.minimized = true;
          saveBuddyPrefs();
          applyMinimized();
          showToast("Buddy tucked into the corner — click 'Buddy' anytime to bring back.");
          return;
        }
        if (act === "party") { startPartyMode(); return; }
        if (act === "fetch") { launchFetchBall(); return; }
        if (act === "snack") { dropSnack(); return; }
        if (act === "chaos") { setChaos(!chaosActive); return; }
        setMood(act);
      });
    });

    closeBtn.addEventListener("click", () => popover.classList.add("hidden"));
    restoreBtn.addEventListener("click", () => {
      buddyPrefs.minimized = false;
      saveBuddyPrefs();
      applyMinimized();
      resizeCanvas();
      popover.classList.remove("hidden");
      setMood("wave", "Back in orbit! Ready whenever you are.");
    });

    // Click vs. Drag + Fling handling on the floating buddy
    let dragState = null;
    stageBtn.addEventListener("pointerdown", (e) => {
      fling.active = false;
      const rect = dock.getBoundingClientRect();
      dragState = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        lastT: performance.now(),
        vx: 0,
        vy: 0,
        origLeft: rect.left,
        origTop: rect.top,
        moved: false
      };
      stageBtn.setPointerCapture(e.pointerId);
    });

    stageBtn.addEventListener("pointermove", (e) => {
      if (!dragState || e.pointerId !== dragState.id) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const nowT = performance.now();
      const dtMs = Math.max(8, nowT - dragState.lastT);
      dragState.vx = ((e.clientX - dragState.lastX) / dtMs) * 16;
      dragState.vy = ((e.clientY - dragState.lastY) / dtMs) * 16;
      dragState.lastX = e.clientX;
      dragState.lastY = e.clientY;
      dragState.lastT = nowT;

      if (!dragState.moved && Math.hypot(dx, dy) > 6) {
        dragState.moved = true;
        popover.classList.add("hidden");
      }
      if (dragState.moved) {
        setDockXY(dragState.origLeft + dx, dragState.origTop + dy);
      }
    });

    stageBtn.addEventListener("pointerup", (e) => {
      if (!dragState || e.pointerId !== dragState.id) return;
      const wasDrag = dragState.moved;
      const releaseVx = dragState.vx;
      const releaseVy = dragState.vy;
      dragState = null;
      if (wasDrag) {
        const speed = Math.hypot(releaseVx, releaseVy);
        if (speed > 4.5) {
          // Fling Buddy across the screen to bounce off edges!
          fling.active = true;
          fling.vx = Math.max(-28, Math.min(28, releaseVx * 1.15));
          fling.vy = Math.max(-28, Math.min(28, releaseVy * 1.15));
          updateFloatingStopVisibility();
          bot.spinVel = (releaseVx >= 0 ? 1 : -1) * 0.32;
          bot.happyTimer = 1.6;
          spawnParticles(12, [pal.sky, pal.amber, pal.teal], 1.1);
          chime([[587.33, 0, 0.06], [880, 0.04, 0.09]], "triangle", 0.045);
        } else {
          saveBuddyPrefs();
          bot.vScaleX += 0.16;
          bot.vScaleY -= 0.14;
          spawnParticles(8, [pal.sky, pal.teal], 0.8);
        }
      } else {
        // Friendly boop + toggle popover with fresh briefing
        bot.boops += 1;
        bot.vScaleX = 0.28;
        bot.vScaleY = -0.25;
        bot.happyTimer = 1.5;
        spawnParticles(14, [pal.sky, pal.sage, pal.amber, pal.teal], 1.0);
        chime([[587.33, 0, 0.07], [880, 0.05, 0.12]], "sine", 0.045);
        if (buddyPrefs.mood === "sleepy") buddyPrefs.mood = "wave";
        const opening = popover.classList.contains("hidden");
        if (opening) {
          popover.classList.remove("hidden");
          speechEl.textContent = buildBriefingLine();
        } else {
          speechEl.textContent = buildBriefingLine();
        }
      }
    });

    stageBtn.addEventListener("dblclick", () => {
      popover.classList.remove("hidden");
      setMood("celebrate");
    });

    function roundRectPath(x, y, w, h, r) {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    function drawStar(cx, cy, outerR, innerR, color) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    }

    let lastTs = performance.now();
    function frame(ts) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (!buddyPrefs.minimized) {
        bot.time += dt;
        const m = buddyPrefs.mood;
        bot.orbitAngle += dt * (m === "sleepy" ? 0.55 : m === "celebrate" ? 3.1 : 1.5);
        bot.wavePhase += dt * (m === "celebrate" ? 11 : 6.4);
        if (bot.happyTimer > 0) bot.happyTimer = Math.max(0, bot.happyTimer - dt);

        bot.nextBlink -= dt;
        if (bot.nextBlink <= 0) {
          bot.blink = 1;
          bot.nextBlink = 2.6 + Math.random() * 2.8;
        }
        if (bot.blink > 0) bot.blink = Math.max(0, bot.blink - dt * 6.5);

        bot.vScaleX = (bot.vScaleX + (1 - bot.scaleX) * 0.22) * 0.74;
        bot.vScaleY = (bot.vScaleY + (1 - bot.scaleY) * 0.22) * 0.74;
        bot.scaleX += bot.vScaleX;
        bot.scaleY += bot.vScaleY;

        bot.spinAngle += bot.spinVel;
        bot.spinVel *= 0.9;
        if (Math.abs(bot.spinVel) < 0.005) bot.spinAngle *= 0.84;

        // Pause Buddy movement completely whenever its settings popover is open or hovered!
        const menuOpen = !popover.classList.contains("hidden");
        const buddyFrozen = menuOpen || buddyHovered;

        // Step Fling / Fetch / Chaos / Swarm physics
        if (fling.active && !dragState && !buddyFrozen) {
          const cur = getDockXY();
          const res = setDockXY(cur.x + fling.vx, cur.y + fling.vy);
          if (res.hitX) {
            fling.vx = -fling.vx * 0.78;
            bot.vScaleX = -0.26;
            bot.vScaleY = 0.24;
            spawnParticles(8, [pal.sky, pal.amber], 0.9);
            chime([[440, 0, 0.05]], "sine", 0.03);
          }
          if (res.hitY) {
            fling.vy = -fling.vy * 0.78;
            bot.vScaleX = 0.26;
            bot.vScaleY = -0.24;
            spawnParticles(8, [pal.sky, pal.amber], 0.9);
            chime([[523.25, 0, 0.05]], "sine", 0.03);
          }
          fling.vx *= 0.962;
          fling.vy *= 0.962;
          if (Math.hypot(fling.vx, fling.vy) < 0.45) {
            fling.active = false;
            saveBuddyPrefs();
            updateFloatingStopVisibility();
          }
        }

        if (activeToy && !dragState && !menuOpen) {
          activeToy.age += dt;
          if (activeToy.type === "ball" && !activeToy.caught) {
            activeToy.vy += 0.34;
            activeToy.x += activeToy.vx;
            activeToy.y += activeToy.vy;
            const maxBx = window.innerWidth - 32;
            const maxBy = window.innerHeight - 32;
            if (activeToy.x < 10) { activeToy.x = 10; activeToy.vx = -activeToy.vx * 0.82; }
            if (activeToy.x > maxBx) { activeToy.x = maxBx; activeToy.vx = -activeToy.vx * 0.82; }
            if (activeToy.y < 10) { activeToy.y = 10; activeToy.vy = -activeToy.vy * 0.82; }
            if (activeToy.y > maxBy) {
              activeToy.y = maxBy;
              activeToy.vy = -activeToy.vy * 0.76;
              activeToy.vx *= 0.94;
            }
            activeToy.el.style.transform = `translate(${Math.round(activeToy.x)}px, ${Math.round(activeToy.y)}px)`;
          }

          const cur = getDockXY();
          const cxB = cur.x + cur.w * 0.5;
          const cyB = cur.y + cur.h * 0.5;
          const tx = activeToy.caught ? activeToy.origX + cur.w * 0.5 : activeToy.x + 12;
          const ty = activeToy.caught ? activeToy.origY + cur.h * 0.5 : activeToy.y + 12;
          const ddx = tx - cxB;
          const ddy = ty - cyB;
          const dDist = Math.hypot(ddx, ddy) || 1;
          const chaseSpd = activeToy.type === "ball" ? 8.2 : 6.4;
          setDockXY(cur.x + (ddx / dDist) * Math.min(chaseSpd, dDist), cur.y + (ddy / dDist) * Math.min(chaseSpd, dDist));

          if (!activeToy.caught && dDist < 34 && activeToy.age > 0.3) {
            if (activeToy.type === "snack") {
              bot.happyTimer = 2.2;
              bot.vScaleX = 0.3;
              bot.vScaleY = -0.26;
              spawnParticles(18, [pal.amber, pal.sage, pal.peach], 1.15);
              chime([[523.25, 0, 0.06], [659.25, 0.05, 0.06], [783.99, 0.1, 0.12]], "triangle", 0.045);
              clearToy();
              saveBuddyPrefs();
              updateFloatingStopVisibility();
              showToast("Buddy chomped the snack! Energy restored.");
            } else {
              activeToy.caught = true;
              activeToy.el.remove();
              bot.happyTimer = 2.0;
              bot.spinVel = 0.3;
              spawnParticles(16, [pal.sky, pal.sage, pal.amber], 1.1);
              chime([[659.25, 0, 0.07], [880, 0.06, 0.12]], "triangle", 0.045);
            }
          } else if (activeToy.caught && dDist < 16) {
            clearToy();
            saveBuddyPrefs();
            updateFloatingStopVisibility();
            showToast("Buddy brought the ball back!");
          }
        }

        if (chaosActive && !dragState && !activeToy && !fling.active && !buddyFrozen) {
          chaosNextAction -= dt;
          if (chaosNextAction <= 0) {
            const roll = Math.random();
            if (roll < 0.35) {
              spawnChaosMeme();
              chaosModePhase = "wander";
              chaosTarget = {
                x: 40 + Math.random() * Math.max(100, window.innerWidth - 160),
                y: 90 + Math.random() * Math.max(100, window.innerHeight - 200)
              };
            } else if (roll < 0.7) {
              chaosModePhase = "stalk";
            } else {
              chaosModePhase = "wander";
              chaosTarget = {
                x: 40 + Math.random() * Math.max(100, window.innerWidth - 160),
                y: 90 + Math.random() * Math.max(100, window.innerHeight - 200)
              };
            }
            chaosNextAction = 3.8 + Math.random() * 2.8;
          }
          const cur = getDockXY();
          const goalX = chaosModePhase === "stalk" && mouse.active ? mouse.x - cur.w * 0.5 + 36 : chaosTarget.x;
          const goalY = chaosModePhase === "stalk" && mouse.active ? mouse.y - cur.h * 0.5 + 28 : chaosTarget.y;
          const cdx = goalX - cur.x;
          const cdy = goalY - cur.y;
          const cDist = Math.hypot(cdx, cdy) || 1;
          if (cDist > 12) {
            const step = Math.min(2.2, cDist * 0.05);
            const moved = setDockXY(cur.x + (cdx / cDist) * step, cur.y + (cdy / cDist) * step);
            chaosStepDist += step;
            if (chaosStepDist > 38) {
              chaosStepDist = 0;
              dropFootprint(moved.x + cur.w * 0.5 - 7, moved.y + cur.h - 10);
            }
          }
        }

        if (swarmBots.length) {
          const maxSx = Math.max(40, window.innerWidth - 62);
          const maxSy = Math.max(40, window.innerHeight - 62);
          for (let i = 0; i < swarmBots.length; i++) {
            const sb = swarmBots[i];
            sb.x += sb.vx;
            sb.y += sb.vy;
            if (sb.x < 6) { sb.x = 6; sb.vx = Math.abs(sb.vx); }
            if (sb.x > maxSx) { sb.x = maxSx; sb.vx = -Math.abs(sb.vx); }
            if (sb.y < 6) { sb.y = 6; sb.vy = Math.abs(sb.vy); }
            if (sb.y > maxSy) { sb.y = maxSy; sb.vy = -Math.abs(sb.vy); }
            // Bounce mini-buddies off each other
            for (let j = i + 1; j < swarmBots.length; j++) {
              const ob = swarmBots[j];
              const bdx = ob.x - sb.x;
              const bdy = ob.y - sb.y;
              if (Math.hypot(bdx, bdy) < 52) {
                const tvx = sb.vx; const tvy = sb.vy;
                sb.vx = ob.vx; sb.vy = ob.vy;
                ob.vx = tvx; ob.vy = tvy;
              }
            }
            sb.el.style.transform = `translate(${Math.round(sb.x)}px, ${Math.round(sb.y)}px)`;
            sb.chatCooldown -= dt;
            if (sb.chatCooldown <= 0) {
              sb.chatEl.textContent = SWARM_LINES[Math.floor(Math.random() * SWARM_LINES.length)];
              sb.chatEl.classList.remove("hidden");
              sb.chatTimer = 2.0;
              sb.chatCooldown = 3.2 + Math.random() * 3.5;
            }
            if (sb.chatTimer > 0) {
              sb.chatTimer -= dt;
              if (sb.chatTimer <= 0) sb.chatEl.classList.add("hidden");
            }
          }
        }

        // Global mouse eye-tracking relative to buddy's screen center
        const rect = stageBtn.getBoundingClientRect();
        const bx = rect.left + rect.width * 0.5;
        const by = rect.top + rect.height * 0.5;
        const dx = mouse.active ? mouse.x - bx : 0;
        const dy = mouse.active ? mouse.y - by : 0;
        const dist = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, dist / 240);
        const targetEx = m === "sleepy" ? 0 : (dx / dist) * 5.2 * reach;
        const targetEy = m === "sleepy" ? 1.5 : (dy / dist) * 3.4 * reach;
        bot.eyeX += (targetEx - bot.eyeX) * 0.16;
        bot.eyeY += (targetEy - bot.eyeY) * 0.16;
        const targetTilt = m === "sleepy" ? 0 : Math.max(-0.14, Math.min(0.14, (dx / 650) * 0.14));
        bot.tilt += (targetTilt - bot.tilt) * 0.12;

        if (m === "sleepy" && Math.random() < dt * 1.2) {
          zzz.push({ x: size * 0.72, y: size * 0.24, vx: 0.16, vy: -0.35, life: 1 });
        }
        for (let i = zzz.length - 1; i >= 0; i--) {
          zzz[i].x += zzz[i].vx;
          zzz[i].y += zzz[i].vy;
          zzz[i].life -= dt * 0.55;
          if (zzz[i].life <= 0) zzz.splice(i, 1);
        }
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.06;
          p.life -= p.decay;
          if (p.life <= 0) particles.splice(i, 1);
        }

        // Render
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, size, size);

        const s = size / 96;
        const cx = size * 0.5;
        const hover = Math.sin(bot.time * (m === "sleepy" ? 1.5 : 2.8)) * (m === "sleepy" ? 2.2 : 4.2) * s;
        const cy = size * 0.49 + hover;
        const accent = accentForMood(m);

        // Soft floating shadow
        ctx.fillStyle = pal.isDark ? "rgba(0,0,0,0.42)" : "rgba(15,23,42,0.16)";
        ctx.beginPath();
        ctx.ellipse(cx, size - 9 * s, (22 - hover * 0.35) * s, 4.5 * s, 0, 0, Math.PI * 2);
        ctx.fill();

        // Orbiting satellite behind
        const satX = cx + Math.cos(bot.orbitAngle) * 38 * s;
        const satY = cy + Math.sin(bot.orbitAngle) * 11 * s;
        if (Math.sin(bot.orbitAngle) < 0) drawStar(satX, satY, 4 * s, 1.8 * s, accent);

        // Body group
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(bot.tilt + Math.sin(bot.spinAngle) * 0.22);
        ctx.scale(bot.scaleX * s, bot.scaleY * s);

        // Antenna
        ctx.strokeStyle = pal.shellRim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(0, -32);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, -34, 3.3, 0, Math.PI * 2);
        ctx.fill();

        // Floating hand-pads
        const rWave = (m === "wave" || m === "celebrate") ? -8 + Math.sin(bot.wavePhase) * 6 : 4 + Math.cos(bot.time * 3) * 2;
        const lWave = m === "celebrate" ? -8 - Math.sin(bot.wavePhase) * 6 : 4 + Math.sin(bot.time * 3) * 2;
        ctx.fillStyle = pal.shellTop;
        ctx.strokeStyle = pal.shellRim;
        ctx.lineWidth = 1.4;
        ctx.save();
        ctx.translate(-32, lWave);
        ctx.rotate(m === "celebrate" ? 0.45 : -0.18);
        roundRectPath(-4.5, -7, 9, 14, 4.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(32, rWave);
        ctx.rotate((m === "wave" || m === "celebrate") ? -0.5 + Math.sin(bot.wavePhase) * 0.3 : 0.18);
        roundRectPath(-4.5, -7, 9, 14, 4.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Capsule shell
        const grad = ctx.createLinearGradient(0, -25, 0, 25);
        grad.addColorStop(0, pal.shellTop);
        grad.addColorStop(1, pal.shellBottom);
        roundRectPath(-26, -24, 52, 47, 21);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = pal.shellRim;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // Side ear accents
        ctx.fillStyle = accent;
        roundRectPath(-29, -6, 4, 12, 2);
        ctx.fill();
        roundRectPath(25, -6, 4, 12, 2);
        ctx.fill();

        // Face visor
        roundRectPath(-19.5, -14.5, 39, 28, 12);
        ctx.fillStyle = pal.visor;
        ctx.fill();

        // Eyes & smile
        ctx.save();
        ctx.translate(bot.eyeX, bot.eyeY);
        const eyeCol = m === "celebrate" ? "#34d399" : m === "brief" ? "#fbbf24" : "#38bdf8";
        ctx.fillStyle = eyeCol;
        ctx.strokeStyle = eyeCol;
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";

        const happy = bot.happyTimer > 0 || m === "celebrate";
        if (m === "sleepy") {
          [-8, 8].forEach((ex) => {
            ctx.beginPath();
            ctx.arc(ex, -1, 3.8, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
          });
        } else if (happy) {
          [-8, 8].forEach((ex) => {
            ctx.beginPath();
            ctx.arc(ex, 1, 4, 1.15 * Math.PI, 1.85 * Math.PI);
            ctx.stroke();
          });
        } else if (bot.blink > 0.35) {
          [-8, 8].forEach((ex) => {
            ctx.beginPath();
            ctx.moveTo(ex - 4, -1.5);
            ctx.lineTo(ex + 4, -1.5);
            ctx.stroke();
          });
        } else {
          [-8, 8].forEach((ex) => {
            ctx.beginPath();
            ctx.ellipse(ex, -2, 3.4, 4.9, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(ex + 1.1, -3.7, 1.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = eyeCol;
          });
        }

        ctx.lineWidth = 1.9;
        if (m === "sleepy") {
          ctx.beginPath();
          ctx.arc(0, 6.5, 2, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 4.5, happy ? 5 : 3.8, 0.14 * Math.PI, 0.86 * Math.PI);
          ctx.stroke();
        }
        ctx.restore();

        // Seasonal & Fun Accessories (Shades, Santa Hat, Party Hat, Crown, Hockey Helmet, Top Hat)
        const hat = buddyPrefs.hat || "none";
        if (hat === "shades") {
          ctx.save();
          ctx.translate(bot.eyeX * 0.75, bot.eyeY * 0.75);
          ctx.fillStyle = "#0b111a";
          ctx.strokeStyle = "#cbd5e1";
          ctx.lineWidth = 1.4;
          roundRectPath(-16.5, -7.2, 14.5, 9.2, 3);
          ctx.fill(); ctx.stroke();
          roundRectPath(2, -7.2, 14.5, 9.2, 3);
          ctx.fill(); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-2, -4);
          ctx.lineTo(2, -4);
          ctx.stroke();
          // Lens glint
          ctx.strokeStyle = "rgba(255,255,255,0.55)";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-13.5, -5.2); ctx.lineTo(-10.5, -1.2);
          ctx.moveTo(5, -5.2); ctx.lineTo(8, -1.2);
          ctx.stroke();
          ctx.restore();
        } else if (hat === "santa") {
          ctx.save();
          const pomBob = Math.sin(bot.time * 5.2) * 1.8;
          ctx.fillStyle = "#c81e1e";
          ctx.beginPath();
          ctx.moveTo(-21, -21);
          ctx.quadraticCurveTo(-2, -44, 18, -32 + pomBob);
          ctx.lineTo(20, -21);
          ctx.closePath();
          ctx.fill();
          // Fluffy white brim
          ctx.fillStyle = "#f8fafc";
          roundRectPath(-23, -24.5, 46, 7, 3.5);
          ctx.fill();
          // Pom-pom
          ctx.beginPath();
          ctx.arc(20, -31 + pomBob, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (hat === "party") {
          ctx.save();
          ctx.fillStyle = "#0f766e";
          ctx.beginPath();
          ctx.moveTo(-14, -22);
          ctx.lineTo(0, -45);
          ctx.lineTo(14, -22);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-9, -29); ctx.lineTo(9, -29);
          ctx.moveTo(-5, -36); ctx.lineTo(5, -36);
          ctx.stroke();
          drawStar(0, -45, 5, 2.2, "#fbbf24");
          ctx.restore();
        } else if (hat === "crown") {
          ctx.save();
          ctx.fillStyle = "#eab308";
          ctx.strokeStyle = "#a16207";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-15, -22);
          ctx.lineTo(-17, -36);
          ctx.lineTo(-7, -29);
          ctx.lineTo(0, -40);
          ctx.lineTo(7, -29);
          ctx.lineTo(17, -36);
          ctx.lineTo(15, -22);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#dc2626";
          ctx.beginPath();
          ctx.arc(0, -27, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (hat === "hockey") {
          ctx.save();
          ctx.fillStyle = "#182a35";
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, -14, 24.5, Math.PI, 0);
          ctx.lineTo(24.5, -10);
          ctx.lineTo(-24.5, -10);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Cage visor bars
          ctx.strokeStyle = "rgba(226,232,240,0.75)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-18, -8); ctx.lineTo(18, -8);
          ctx.moveTo(-17, -1); ctx.lineTo(17, -1);
          ctx.moveTo(-15, 6); ctx.lineTo(15, 6);
          ctx.moveTo(-8, -11); ctx.lineTo(-8, 8);
          ctx.moveTo(0, -11); ctx.lineTo(0, 9);
          ctx.moveTo(8, -11); ctx.lineTo(8, 8);
          ctx.stroke();
          ctx.restore();
        } else if (hat === "tophat") {
          ctx.save();
          ctx.fillStyle = "#18222c";
          roundRectPath(-24, -24, 48, 4.5, 2);
          ctx.fill();
          roundRectPath(-14, -44, 28, 21, 3);
          ctx.fill();
          ctx.fillStyle = "#b45309";
          ctx.fillRect(-14, -28.5, 28, 3.6);
          ctx.restore();
        }

        ctx.restore(); // end body

        // Orbiting satellite in front
        if (Math.sin(bot.orbitAngle) >= 0) drawStar(satX, satY, 4.4 * s, 2 * s, accent);

        // Sleepy Zzz
        zzz.forEach((z) => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, z.life);
          ctx.fillStyle = pal.muted;
          ctx.font = `700 ${Math.round(11 * s)}px system-ui, sans-serif`;
          ctx.fillText("z", z.x, z.y);
          ctx.restore();
        });

        // Particles
        particles.forEach((p) => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        ctx.restore();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- Auth Flow & Cloud Boot ---------------- */
  function bindAuthUI() {
    const authForm = document.getElementById("authForm");
    const authEmail = document.getElementById("authEmail");
    const authPassword = document.getElementById("authPassword");
    const authPwEye = document.getElementById("authPwEye");
    const authMsg = document.getElementById("authMsg");
    const authSubmitBtn = document.getElementById("authSubmitBtn");

    if (authPwEye && authPassword) {
      authPwEye.addEventListener("click", () => {
        const show = authPassword.type === "password";
        authPassword.type = show ? "text" : "password";
        authPwEye.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    }

    if (authForm) {
      authForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        authMsg.classList.add("hidden");
        authSubmitBtn.disabled = true;
        authSubmitBtn.textContent = "Signing in…";
        try {
          const { error } = await sb.auth.signInWithPassword({
            email: authEmail.value.trim(),
            password: authPassword.value
          });
          if (error) {
            authMsg.textContent = error.message;
            authMsg.classList.remove("hidden", "ok");
          }
        } catch (err) {
          authMsg.textContent = err.message || "Sign-in failed.";
          authMsg.classList.remove("hidden", "ok");
        } finally {
          authSubmitBtn.disabled = false;
          authSubmitBtn.textContent = "Sign In to Morning Canvas";
        }
      });
    }
  }

  function showSignedOut() {
    currentUser = null;
    document.getElementById("authScreen").classList.remove("hidden");
    document.getElementById("appShell").classList.add("hidden");
    document.getElementById("floatingBuddyDock").classList.add("hidden");
  }

  async function enterDashboard(user) {
    currentUser = user;
    document.getElementById("authScreen").classList.add("hidden");
    document.getElementById("appShell").classList.remove("hidden");
    document.getElementById("floatingBuddyDock").classList.remove("hidden");

    const emailLbl = document.getElementById("accountEmailLabel");
    if (emailLbl) emailLbl.textContent = user.email || "Signed in";

    if (!appBooted) {
      appBooted = true;
      bindEvents();
      setInterval(updateClock, 15000);
      setInterval(() => {
        if (!currentUser) return;
        countdownSec -= 1;
        if (countdownSec <= 0) {
          refreshAll(false);
        }
        const m = Math.floor(countdownSec / 60);
        const s = String(countdownSec % 60).padStart(2, "0");
        document.getElementById("autoCountdown").textContent = `Next auto-check in ${m}:${s}`;
      }, 1000);

      document.addEventListener("visibilitychange", () => {
        if (!currentUser) return;
        if (document.visibilityState === "visible") {
          pullCloudState(true).then(() => renderAll());
          fetchCloudFeed();
          fetchRenewals();
          fetchHomestead();
          fetchPunchList();
        } else if (cloudSaveTimer) {
          clearTimeout(cloudSaveTimer);
          cloudSaveTimer = null;
          pushCloudStateNow();
        }
      });
    }

    renderAll();
    if (!buddyStarted) {
      buddyStarted = true;
      initFloatingBuddy();
    }

    setCloudBadge("syncing", "Loading cloud…");
    await Promise.all([pullCloudState(false), fetchCloudFeed(), fetchRenewals(), fetchHomestead(), fetchPunchList(), fetchLiveWeather(true)]);
    renderAll();
    setCloudBadge("ok", "Cloud synced");
    setupRealtimeSync();
  }

  bindAuthUI();
  applyTheme();

  sb.auth.onAuthStateChange((_event, session) => {
    if (session && session.user) {
      if (!currentUser || currentUser.id !== session.user.id) {
        enterDashboard(session.user);
      }
    } else {
      showSignedOut();
    }
  });

  sb.auth.getSession().then(({ data }) => {
    if (data && data.session && data.session.user) {
      enterDashboard(data.session.user);
    } else {
      showSignedOut();
    }
  });
})();
