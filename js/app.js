(function () {
  'use strict';

  var PPApp = window.PPApp;
  var Planner = PPApp.Planner;
  var RecipeGenerator = PPApp.RecipeGenerator;

  var APP_VERSION = 'v44';

  var STORAGE_KEYS = {
    plan: 'pp_plan_v23',
    prefs: 'pp_prefs_v5',
    favorites: 'pp_favorites_v1',
    shoppingChecked: 'pp_shopping_checked_v1',
    shoppingManual: 'pp_shopping_manual_v1',
    customRecipes: 'pp_custom_recipes_v1',
    lockedMeals: 'pp_locks_v1',
    eatenMeals: 'pp_eaten_v1',
    waterLog: 'pp_water_v1',
    homeStaples: 'pp_home_staples_v1',
    cafeHistory: 'pp_cafe_history_v1',
    mealHistory: 'pp_meal_history_v1',
    weightLog: 'pp_weight_log_v1',
    theme: 'pp_theme_v1'
  };

  var DEFAULT_HOME_STAPLES = {
    'оливковое масло': true,
    'соль и специи': true,
    'корица': true,
    'ванилин': true
  };

  var EXCLUDED_PRESETS = ['Цветная капуста', 'Грибы', 'Рыба', 'Орехи', 'Мед', 'Лук', 'Сельдерей', 'Творог'];

  function getTodayDayIdx() {
    return (new Date().getDay() + 6) % 7;
  }

  function swapDayKeyedMap(mapObj, idxA, idxB) {
    var src = mapObj || {};
    var next = {};
    var pA = idxA + ':';
    var pB = idxB + ':';
    Object.keys(src).forEach(function (k) {
      if (k.indexOf(pA) === 0) {
        next[pB + k.slice(pA.length)] = src[k];
      } else if (k.indexOf(pB) === 0) {
        next[pA + k.slice(pB.length)] = src[k];
      } else {
        next[k] = src[k];
      }
    });
    return next;
  }

  var state = {
    tab: 'plan',
    planMode: 'day', // 'day' | 'week'
    selectedDayIdx: getTodayDayIdx(),
    activeRecipeDayIdx: null,
    searchQuery: '',
    selectedCat: 'all',
    selectedTag: '',
    prefs: Planner.normalizePrefs(loadJson(STORAGE_KEYS.prefs, null)),
    customRecipes: loadJson(STORAGE_KEYS.customRecipes, []),
    favorites: loadJson(STORAGE_KEYS.favorites, {}),
    shoppingChecked: loadJson(STORAGE_KEYS.shoppingChecked, {}),
    shoppingManual: loadJson(STORAGE_KEYS.shoppingManual, []),
    lockedMeals: loadJson(STORAGE_KEYS.lockedMeals, {}),
    eatenMeals: loadJson(STORAGE_KEYS.eatenMeals, {}),
    waterLog: loadJson(STORAGE_KEYS.waterLog, {}),
    homeStaples: (function () {
      var saved = loadJson(STORAGE_KEYS.homeStaples, null);
      return saved && typeof saved === 'object' ? saved : Object.assign({}, DEFAULT_HOME_STAPLES);
    })(),
    homeStaplesExpanded: false,
    cafeHistory: Planner.normalizeCafeHistory(loadJson(STORAGE_KEYS.cafeHistory, [])),
    cafeDayOverride: null,
    cafeDraftCuisine: '',
    mealHistory: Planner.normalizeMealHistory(loadJson(STORAGE_KEYS.mealHistory, null)),
    offPlanFormOpen: false,
    offPlanDraftPreset: '',
    weightLog: (function () {
      var saved = loadJson(STORAGE_KEYS.weightLog, null);
      return saved && typeof saved === 'object' ? saved : {};
    })(),
    theme: loadJson(STORAGE_KEYS.theme, 'auto'),
    timer: { running: false, remainingSec: 0, totalSec: 0, title: '', intervalId: null },
    wakeLockSentinel: null,
    wakeLockEnabled: false,
    wakeLockWanted: false,
    shopDays: 7,
    swapSourceDayIdx: 0,
    plan: loadJson(STORAGE_KEYS.plan, null),
    activeRecipeId: null,
    activeServings: 1,
    activeRecipeBatch: null,
    activeRecipeSlot: null,
    activeRecipeDraft: null,
    activeSwapIngIdx: null,
    planShopExpanded: true,
    draftPeople: [],
    fridge: {
      ingredients: [],
      category: 'auto',
      style: 'auto',
      variant: 0,
      servings: 1,
      options: [],
      selectedOptionIdx: 0,
      parsedItems: [],
      savedIds: {}
    },
    phoneUrl: ''
  };

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      // Ignore quota errors
    }
  }

  function getAllRecipes() {
    var custom = (state.customRecipes || []).map(function (r) {
      return r && r.category === 'snack' ? Object.assign({}, r, { category: 'fruit' }) : r;
    });
    return PPApp.DEFAULT_RECIPES.concat(custom);
  }

  function getRecipeMap() {
    return Planner.buildRecipeMap(getAllRecipes());
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pluralizeDays(n) {
    if (n === 1) return '1 день';
    if (n >= 2 && n <= 4) return n + ' дня';
    return n + ' дней';
  }

  function pluralizePortions(n) {
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return n + ' порция';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return n + ' порции';
    return n + ' порций';
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.hidden = true;
    }, 2600);
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { showToast(successMsg || 'Скопировано'); },
        function () { fallbackCopy(text, successMsg); }
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || 'Скопировано');
    } catch (e) {
      showToast('Не удалось скопировать');
    }
    document.body.removeChild(ta);
  }

  function shareOrCopy(title, text, fallbackToast) {
    if (navigator.share) {
      navigator.share({ title: title, text: text }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyToClipboard(text, fallbackToast);
      });
    } else {
      copyToClipboard(text, fallbackToast);
    }
  }

  function formatNum(n) {
    var r = Math.round(n * 10) / 10;
    return r % 1 === 0 ? String(Math.round(r)) : String(r);
  }

  function ensurePlan() {
    if (!state.plan || !Array.isArray(state.plan.days) || state.plan.days.length !== 7) {
      state.plan = Planner.generateWeeklyPlan(getAllRecipes(), state.prefs);
      saveJson(STORAGE_KEYS.plan, state.plan);
    }
  }

  // ==================== NAVIGATION & MODALS ====================
  function switchTab(tabName) {
    state.tab = tabName;
    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.toggle('view--active', v.id === 'view-' + tabName);
    });
    document.querySelectorAll('.bottom-nav__item').forEach(function (btn) {
      btn.classList.toggle('bottom-nav__item--active', btn.getAttribute('data-tab') === tabName);
    });
    if (tabName === 'shopping') renderShopping();
    if (tabName === 'recipes') renderRecipes();
    if (tabName === 'settings') renderSettings();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openModal(id) {
    var el = document.getElementById(id);
    if (el) el.hidden = false;
  }

  function closeModal(id) {
    var el = document.getElementById(id);
    if (el) el.hidden = true;
    if (id === 'modal-recipe') {
      state.activeRecipeDraft = null;
      state.activeSwapIngIdx = null;
      state.activeRecipeSlot = null;
      releaseWakeLock();
    }
  }

  // ==================== THEME CONTROLLER ====================
  function getEffectiveTheme() {
    if (state.theme === 'dark' || state.theme === 'light') return state.theme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme() {
    var eff = getEffectiveTheme();
    document.documentElement.setAttribute('data-theme', eff);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', eff === 'dark' ? '#101714' : '#2E7D5B');
    }
    var toggleBtn = document.getElementById('btn-theme-toggle');
    if (toggleBtn) {
      toggleBtn.textContent = eff === 'dark' ? '☀️' : '🌙';
      toggleBtn.title = eff === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
    }
    var sel = document.getElementById('setting-theme');
    if (sel) sel.value = state.theme || 'auto';
  }

  function setThemeMode(mode) {
    state.theme = (mode === 'dark' || mode === 'light' || mode === 'auto') ? mode : 'auto';
    saveJson(STORAGE_KEYS.theme, state.theme);
    applyTheme();
  }

  // ==================== COOKING MODE: WAKE LOCK & TIMER ====================
  function updateWakeLockButton() {
    var btn = document.getElementById('btn-wake-lock');
    if (!btn) return;
    btn.classList.toggle('cook-btn--active', !!state.wakeLockEnabled);
    btn.textContent = state.wakeLockEnabled ? '☀️ Экран не гаснет' : '☀️ Не гасить экран';
  }

  function releaseWakeLock(keepWanted) {
    if (!keepWanted) {
      state.wakeLockWanted = false;
    }
    state.wakeLockEnabled = false;
    if (state.wakeLockSentinel) {
      try {
        state.wakeLockSentinel.release();
      } catch (e) {
        // Ignore release errors
      }
      state.wakeLockSentinel = null;
    }
    updateWakeLockButton();
  }

  function requestWakeLockSilent() {
    if (!('wakeLock' in navigator) || !state.wakeLockWanted) return;
    navigator.wakeLock.request('screen').then(function (sentinel) {
      state.wakeLockSentinel = sentinel;
      state.wakeLockEnabled = true;
      sentinel.addEventListener('release', function () {
        state.wakeLockEnabled = false;
        state.wakeLockSentinel = null;
        updateWakeLockButton();
      });
      updateWakeLockButton();
    }).catch(function () {
      // Ignore silent re-acquire failures
    });
  }

  function toggleWakeLock() {
    if (state.wakeLockEnabled || state.wakeLockWanted) {
      releaseWakeLock(false);
      showToast('Блокировка экрана включена как обычно');
      return;
    }
    if (!('wakeLock' in navigator)) {
      showToast('Браузер не поддерживает удержание экрана — увеличьте автоблокировку в настройках');
      return;
    }
    state.wakeLockWanted = true;
    navigator.wakeLock.request('screen').then(function (sentinel) {
      state.wakeLockSentinel = sentinel;
      state.wakeLockEnabled = true;
      sentinel.addEventListener('release', function () {
        state.wakeLockEnabled = false;
        state.wakeLockSentinel = null;
        updateWakeLockButton();
      });
      updateWakeLockButton();
      showToast('Экран не будет гаснуть во время готовки ☀️');
    }).catch(function () {
      state.wakeLockWanted = false;
      showToast('Не удалось удержать экран активным');
    });
  }

  function formatTimerClock(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
  }

  function playTimerBeep() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      [0, 0.25, 0.5].forEach(function (offset) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.18, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.21);
      });
    } catch (e) {
      // Ignore Web Audio blocks
    }
  }

  function updateTimerDisplays() {
    var modalBtn = document.getElementById('btn-cook-timer');
    var modalResetBtn = document.getElementById('btn-cook-timer-reset');
    var barEl = document.getElementById('active-timer-bar');
    var barTitle = document.getElementById('active-timer-title');
    var barTime = document.getElementById('active-timer-time');
    var barToggle = document.getElementById('btn-bar-timer-toggle');

    var hasTimer = state.timer.remainingSec > 0;
    var isSameRecipe = hasTimer && modalBtn && modalBtn.getAttribute('data-recipe-title') === state.timer.title;
    if (modalBtn) {
      var defaultMin = Number(modalBtn.getAttribute('data-default-min')) || 10;
      modalBtn.classList.toggle('cook-btn--active', !!(isSameRecipe && state.timer.running));
      modalBtn.textContent = isSameRecipe
        ? (state.timer.running ? '⏸ ' + formatTimerClock(state.timer.remainingSec) : '▶ ' + formatTimerClock(state.timer.remainingSec))
        : '⏱ Таймер ' + defaultMin + ' мин';
    }
    if (modalResetBtn) {
      modalResetBtn.hidden = !isSameRecipe;
    }
    if (barEl) {
      barEl.hidden = !hasTimer;
      if (hasTimer) {
        if (barTitle) barTitle.textContent = '⏱ ' + (state.timer.title || 'Готовка');
        if (barTime) barTime.textContent = formatTimerClock(state.timer.remainingSec);
        if (barToggle) barToggle.textContent = state.timer.running ? 'Пауза' : 'Продолжить';
      }
    }
  }

  function stopCookTimer() {
    if (state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
    state.timer.running = false;
    state.timer.remainingSec = 0;
    state.timer.totalSec = 0;
    state.timer.title = '';
    updateTimerDisplays();
  }

  function pauseOrResumeCookTimer() {
    if (state.timer.remainingSec <= 0) return;
    if (state.timer.running) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
      state.timer.running = false;
      updateTimerDisplays();
      return;
    }
    state.timer.running = true;
    state.timer.intervalId = setInterval(function () {
      state.timer.remainingSec -= 1;
      if (state.timer.remainingSec <= 0) {
        var finishedTitle = state.timer.title || 'Блюдо';
        stopCookTimer();
        playTimerBeep();
        showToast('⏰ Таймер вышел: ' + finishedTitle + '!');
        return;
      }
      updateTimerDisplays();
    }, 1000);
    updateTimerDisplays();
  }

  function startOrToggleRecipeTimer(minutes, title) {
    if (state.timer.remainingSec > 0 && state.timer.title === title) {
      pauseOrResumeCookTimer();
      return;
    }
    if (state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
    var sec = Math.max(1, Math.round(Number(minutes) || 10)) * 60;
    state.timer.remainingSec = sec;
    state.timer.totalSec = sec;
    state.timer.title = title || 'Готовка';
    state.timer.running = false;
    pauseOrResumeCookTimer();
    showToast('Таймер запущен на ' + Math.round(sec / 60) + ' мин ⏱');
  }

  function getActivePerson() {
    var list = state.prefs.people || Planner.DEFAULT_PEOPLE;
    var idx = state.prefs.activePersonIdx || 0;
    return list[idx] || list[0];
  }

  function getPeopleSummaryText() {
    var list = state.prefs.people || [];
    return list.map(function (per) {
      var n = Planner.calculatePersonNorm(per, state.prefs.balanceGoal);
      return per.name + ' ' + n.targetCalories + ' ккал';
    }).join(' + ');
  }

  function renderPeopleTabs(dayPlan, recipeMap) {
    var tabsEl = document.getElementById('plan-people-tabs');
    var labelEl = document.getElementById('plan-people-label');
    if (!tabsEl) return;
    var list = state.prefs.people || [];
    if (labelEl) {
      labelEl.textContent = list.length === 2
        ? '👥 Рацион сразу на двоих'
        : list.length === 1
          ? '👤 Рацион на 1 человека'
          : '👥 Рацион на ' + list.length + ' чел.';
    }
    var combined = dayPlan && recipeMap ? Planner.computeDayCombinedInfo(dayPlan, recipeMap, state.prefs) : null;

    tabsEl.innerHTML = list.map(function (per, idx) {
      var n = Planner.calculatePersonNorm(per, state.prefs.balanceGoal);
      var icon = per.gender === 'female' ? '👩' : '👨';
      var shareInfo = combined && combined.people[idx]
        ? ' · ' + formatNum(combined.people[idx].scale) + '× (' + combined.people[idx].sharePct + '%)'
        : '';
      return (
        '<button type="button" class="person-tab person-tab--active" data-edit-person-quick="' + idx + '">' +
          '<span class="person-tab__icon">' + icon + '</span>' +
          '<div>' +
            '<div class="person-tab__name">' + escapeHtml(per.name) + ' (' + per.heightCm + '/' + per.weightKg + ')</div>' +
            '<div class="person-tab__meta">' + n.targetCalories + ' ккал' + shareInfo + '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('');
  }

  function renderPeopleSummaryList(containerId, goalId) {
    var el = document.getElementById(containerId);
    if (!el) return;
    var g = goalId || state.prefs.balanceGoal;
    var list = state.prefs.people || [];
    el.innerHTML = list.map(function (per) {
      var n = Planner.calculatePersonNorm(per, g);
      var icon = per.gender === 'female' ? '👩' : '👨';
      return (
        '<div class="person-summary-pill">' +
          '<span>' + icon + ' <strong>' + escapeHtml(per.name) + '</strong> (' + per.heightCm + ' см, ' + per.weightKg + ' кг)</span>' +
          '<strong>' + n.targetCalories + ' ккал</strong>' +
        '</div>'
      );
    }).join('');
  }

  function openPeopleModal() {
    state.draftPeople = (state.prefs.people || Planner.DEFAULT_PEOPLE).map(function (p) {
      return Object.assign({}, p);
    });
    renderPeopleEditor();
    openModal('modal-people');
  }

  function renderPeopleEditor() {
    var listEl = document.getElementById('people-editor-list');
    var addBtn = document.getElementById('btn-add-person');
    if (!listEl) return;

    var actKeys = Object.keys(Planner.ACTIVITY_LEVELS);
    listEl.innerHTML = state.draftPeople.map(function (per, idx) {
      var norm = Planner.calculatePersonNorm(per, state.prefs.balanceGoal);
      var actOpts = actKeys.map(function (k) {
        var lvl = Planner.ACTIVITY_LEVELS[k];
        return '<option value="' + k + '"' + (per.activity === k ? ' selected' : '') + '>' + escapeHtml(lvl.label) + '</option>';
      }).join('');

      return (
        '<div class="person-form-card" data-person-idx="' + idx + '">' +
          '<div class="person-form-card__head">' +
            '<input type="text" class="text-input" data-pfield="name" value="' + escapeHtml(per.name) + '" placeholder="Имя" style="font-weight:700" />' +
            (state.draftPeople.length > 1
              ? '<button type="button" class="btn btn--danger-soft btn--sm" data-del-person="' + idx + '" aria-label="Удалить">✕</button>'
              : '') +
          '</div>' +
          '<div class="form-row-2">' +
            '<div class="form-group">' +
              '<label class="form-label">Пол</label>' +
              '<select class="text-input" data-pfield="gender">' +
                '<option value="male"' + (per.gender === 'male' ? ' selected' : '') + '>👨 Мужской</option>' +
                '<option value="female"' + (per.gender === 'female' ? ' selected' : '') + '>👩 Женский</option>' +
              '</select>' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label">Возраст</label>' +
              '<input type="number" class="text-input" data-pfield="age" min="14" max="95" value="' + per.age + '" />' +
            '</div>' +
          '</div>' +
          '<div class="form-row-2">' +
            '<div class="form-group">' +
              '<label class="form-label">Рост (см)</label>' +
              '<input type="number" class="text-input" data-pfield="heightCm" min="120" max="230" value="' + per.heightCm + '" />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label">Вес (кг)</label>' +
              '<input type="number" class="text-input" data-pfield="weightKg" min="35" max="200" step="0.5" value="' + per.weightKg + '" />' +
            '</div>' +
          '</div>' +
          '<div class="form-group" style="margin-bottom:0">' +
            '<label class="form-label">Активность</label>' +
            '<select class="text-input" data-pfield="activity">' + actOpts + '</select>' +
          '</div>' +
          '<div class="person-form-card__norm" id="person-norm-preview-' + idx + '">' +
            'Норма: ' + norm.targetCalories + ' ккал · Б ' + norm.proteinG + ' / Ж ' + norm.fatG + ' / У ' + norm.carbsG + ' г · Кл ' + norm.fiberTarget + ' г' +
          '</div>' +
        '</div>'
      );
    }).join('');

    if (addBtn) {
      addBtn.hidden = state.draftPeople.length >= 6;
    }
  }

  // ==================== RENDER: WEEKLY PLAN ====================
  function renderPlan() {
    ensurePlan();
    var recipeMap = getRecipeMap();
    var dayControls = document.getElementById('plan-day-controls');
    var container = document.getElementById('plan-meals-container');
    var headerSub = document.getElementById('header-subtitle');
    var goal = Planner.getGoalProfile(state.prefs.balanceGoal);
    var peopleList = state.prefs.people || [];
    var activePerson = getActivePerson();
    var prepDays = state.prefs.prepDays || 1;
    var dayPlan = state.plan.days[state.selectedDayIdx];

    if (headerSub) {
      var subParts = [goal.short, getPeopleSummaryText()];
      if (prepDays > 1) subParts.push('на ' + pluralizeDays(prepDays));
      headerSub.textContent = subParts.join(' · ');
    }

    renderPeopleTabs(dayPlan, recipeMap);

    document.querySelectorAll('[data-prep-days]').forEach(function (btn) {
      btn.classList.toggle('seg-control__btn--active', Number(btn.getAttribute('data-prep-days')) === prepDays);
    });

    document.querySelectorAll('[data-same-ld]').forEach(function (btn) {
      var wantsSame = btn.getAttribute('data-same-ld') === '1';
      btn.classList.toggle('seg-control__btn--active', wantsSame === !!state.prefs.sameLunchDinner);
    });

    document.querySelectorAll('[data-plan-mode]').forEach(function (btn) {
      btn.classList.toggle('view-toggle__btn--active', btn.getAttribute('data-plan-mode') === state.planMode);
    });

    if (state.planMode === 'week') {
      dayControls.hidden = true;
      renderWeekOverview(container, recipeMap);
      renderPlanShopping();
      updateShoppingBadge();
      return;
    }

    dayControls.hidden = false;
    renderDayPills(recipeMap);

    var dayMeta = PPApp.DAYS[state.selectedDayIdx];
    var combined = Planner.computeDayCombinedInfo(dayPlan, recipeMap, state.prefs);
    var totalScale = combined.totalScale || 1;

    document.getElementById('summary-day-label').textContent =
      dayMeta.label + ' · готовим ' + formatNum(totalScale) + '×' + (peopleList.length === 2 ? ' на двоих' : peopleList.length > 1 ? ' на ' + peopleList.length + ' чел.' : '');
    document.getElementById('summary-balance-badge').textContent = 'Баланс ' + combined.avgScore + '%';

    var peopleGridEl = document.getElementById('summary-people-cards');
    if (peopleGridEl) {
      peopleGridEl.innerHTML = combined.people.map(function (entry) {
        var per = entry.person;
        var b = entry.balance;
        var icon = per.gender === 'female' ? '👩' : '👨';
        return (
          '<div class="summary-person-box">' +
            '<div class="summary-person-box__head">' +
              '<span>' + icon + ' ' + escapeHtml(per.name) + '</span>' +
              '<span class="summary-person-box__scale">' + formatNum(entry.scale) + '× (' + entry.sharePct + '%)</span>' +
            '</div>' +
            '<div class="summary-person-box__kcal">' + b.calories + ' <span>/ ' + b.target.calories + ' ккал</span></div>' +
            '<div class="summary-person-box__macros">Б ' + b.protein + ' · Ж ' + b.fat + ' · У ' + b.carbs + ' · Кл ' + b.fiber + ' г</div>' +
          '</div>'
        );
      }).join('');
    }

    var eatenSummaryEl = document.getElementById('day-eaten-summary');
    if (eatenSummaryEl) {
      var mealKeys = Object.keys(dayPlan.meals || {});
      var eatenCount = 0;
      var eatenPerKcal = combined.people.map(function () { return 0; });
      mealKeys.forEach(function (slot) {
        if (state.eatenMeals[state.selectedDayIdx + ':' + slot]) {
          var mealRec = recipeMap[dayPlan.meals[slot]];
          if (mealRec) {
            eatenCount += 1;
            combined.people.forEach(function (entry, idx) {
              eatenPerKcal[idx] += Math.round((mealRec.calories || 0) * entry.scale);
            });
          }
        }
      });
      if (eatenCount > 0) {
        var eatenStr = combined.people.map(function (entry, idx) {
          var ic = entry.person.gender === 'female' ? '👩' : '👨';
          return ic + ' ' + eatenPerKcal[idx] + '/' + entry.balance.calories + ' ккал';
        }).join(' · ');
        eatenSummaryEl.innerHTML =
          '<span>✓ Съедено (' + eatenCount + '/' + mealKeys.length + '): ' + eatenStr + '</span>' +
          '<button type="button" class="text-btn" data-reset-day-eaten style="padding:0;font-size:12px">Сбросить</button>';
        eatenSummaryEl.hidden = false;
      } else {
        eatenSummaryEl.hidden = true;
      }
    }

    document.getElementById('summary-macro-target').textContent =
      'Факт: ' + combined.proteinPct + '% / ' + combined.fatPct + '% / ' + combined.carbsPct + '% · Цель: ' +
      combined.target.proteinPct + '% / ' + combined.target.fatPct + '% / ' + combined.target.carbsPct + '%';
    document.getElementById('macro-bar-p').style.width = combined.proteinPct + '%';
    document.getElementById('macro-bar-f').style.width = combined.fatPct + '%';
    document.getElementById('macro-bar-c').style.width = combined.carbsPct + '%';

    var checksEl = document.getElementById('summary-plate-checks');
    var c = combined.checks;
    var sameDayLD = !!(dayPlan.meals && dayPlan.meals.lunch && dayPlan.meals.lunch === dayPlan.meals.dinner);
    var lastCheckPill = state.prefs.sameLunchDinner
      ? '<span class="plate-pill ' + (sameDayLD ? 'plate-pill--ok' : 'plate-pill--warn') + '">' +
          (sameDayLD ? '✓ Обед = ужин' : '! Разные обед/ужин') + '</span>'
      : '<span class="plate-pill ' + (c.varietyOk ? 'plate-pill--ok' : 'plate-pill--warn') + '">' +
          (c.varietyOk ? '✓' : '!') + ' Разный белок</span>';
    var prodGramsList = combined.people.map(function (e) { return e.balance.checks.produceGrams || 0; });
    var minProd = Math.min.apply(null, prodGramsList);
    var maxProd = Math.max.apply(null, prodGramsList);
    var allProdOk = combined.people.every(function (e) { return !!e.balance.checks.produceOk; });
    var prodLabel = minProd === maxProd ? (minProd + ' г') : (minProd + '–' + maxProd + ' г');
    checksEl.innerHTML =
      '<span class="plate-pill ' + (c.macrosOk ? 'plate-pill--ok' : 'plate-pill--warn') + '">' +
        (c.macrosOk ? '✓' : '!') + ' БЖУ баланс</span>' +
      '<span class="plate-pill ' + (allProdOk ? 'plate-pill--ok' : 'plate-pill--warn') + '">' +
        (allProdOk ? '✓' : '!') + ' Овощи/фрукты ' + prodLabel + '</span>' +
      '<span class="plate-pill ' + (c.fiberOk ? 'plate-pill--ok' : 'plate-pill--warn') + '">' +
        (c.fiberOk ? '✓' : '!') + ' Клетчатка</span>' +
      '<span class="plate-pill ' + (c.hasComplexCarbs ? 'plate-pill--ok' : 'plate-pill--warn') + '">' +
        (c.hasComplexCarbs ? '✓' : '!') + ' Сложные угл.</span>' +
      '<span class="plate-pill ' + (c.hasHealthyFats ? 'plate-pill--ok' : 'plate-pill--warn') + '">' +
        (c.hasHealthyFats ? '✓' : '!') + ' Полезные жиры</span>' +
      lastCheckPill;

    var tipEl = document.getElementById('summary-tip');
    if (combined.tip) {
      tipEl.textContent = '💡 ' + combined.tip;
      tipEl.hidden = false;
    } else {
      tipEl.hidden = true;
    }

    var discEl = document.getElementById('summary-discretionary');
    if (discEl) {
      var discParts = combined.people.map(function (entry) {
        var ic = entry.person.gender === 'female' ? '👩' : '👨';
        var buf = Math.max(80, Math.round((entry.norm.targetCalories * 0.06) / 10) * 10);
        return ic + ' ~' + buf + ' ккал';
      }).join(' · ');
      discEl.innerHTML =
        '⏰ Режим: Завтрак ~08:00 · Обед ~13:00 · Ужин ~18:30 (интервал ~5 ч)<br>' +
        '✨ Свободный запас: ' + discParts + ' — горсть несоленых орехов (~20–30 г), ягоды/сухофрукты к чаю, долька темного шоколада или ПП-десерт из раздела «Рецепты»';
      discEl.hidden = false;
    }

    var slotMeta = {
      breakfast: { label: 'Завтрак', color: '#D97706', emoji: '🌅' },
      lunch: { label: 'Обед', color: '#059669', emoji: '🥗' },
      dinner: { label: 'Ужин', color: '#4F46E5', emoji: '🌙' },
      lunch_dinner: { label: 'Обед и ужин', color: '#059669', emoji: '🍲' },
      salad: { label: 'Салат к ужину', color: '#16A34A', emoji: '🥬' },
      fruit: { label: 'Фрукты', color: '#DB2777', emoji: '🍎' },
      dessert: { label: 'ПП-десерт', color: '#9333EA', emoji: '🍮' }
    };

    var isSameLD = !!(dayPlan.meals && dayPlan.meals.lunch && dayPlan.meals.lunch === dayPlan.meals.dinner);
    var cafeCtx = getActiveCafeContext();
    var cafeInfo = cafeCtx.info;
    var isCafeDay = state.selectedDayIdx === cafeCtx.targetDayIdx;
    var targetCafeSlot = isSameLD ? 'lunch_dinner' : 'dinner';
    var cafeBoxRendered = false;
    var html = '';
    Object.keys(dayPlan.meals).forEach(function (rawSlot) {
      if (isSameLD && rawSlot === 'dinner') return;
      var slot = (isSameLD && rawSlot === 'lunch') ? 'lunch_dinner' : rawSlot;
      var isCombinedSlot = slot === 'lunch_dinner';
      var isCafeTargetSlot = isCafeDay && slot === targetCafeSlot;
      var r = recipeMap[dayPlan.meals[rawSlot]];
      var meta = slotMeta[slot] || slotMeta.fruit;
      if (!r) return;
      var grad = r.gradient || ['#D1FAE5', '#10B981'];
      var batch = Planner.getSlotBatchInfo(state.plan, state.selectedDayIdx, slot);
      var mealsPerDay = isCombinedSlot ? 2 : 1;
      var dayCookPortions = Math.round(totalScale * mealsPerDay * 10) / 10;
      var batchHtml = '';
      if (slot === 'salad') {
        batchHtml =
          '<div class="batch-badge batch-badge--fresh">🥬 Свежий каждый день · не впрок</div>';
      } else if (batch.isBatch) {
        if (batch.isCookDay) {
          var totalPortions = Math.round(batch.span * mealsPerDay * totalScale * 10) / 10;
          var spanNote = isCombinedSlot ? pluralizeDays(batch.span) + ' (обед + ужин, ' + batch.rangeLabel + ')' : pluralizeDays(batch.span) + ' (' + batch.rangeLabel + ')';
          batchHtml =
            '<div class="batch-badge batch-badge--cook">🍳 Готовим на ' +
            spanNote + ' · ' + formatNum(totalPortions) + ' порц. на всех</div>';
        } else {
          batchHtml =
            '<div class="batch-badge batch-badge--reheat">🥡 Готово с ' +
            escapeHtml(batch.cookDayShort) + ' (' + escapeHtml(batch.rangeLabel) + ')</div>';
        }
      } else if (isCombinedSlot) {
        batchHtml =
          '<div class="batch-badge batch-badge--cook">🍲 На обед и ужин · по ' +
          formatNum(totalScale) + ' порц. за прием</div>';
      }

      var perMealKcalStr = combined.people.map(function (entry) {
        var icon = entry.person.gender === 'female' ? '👩' : '👨';
        var kcalOne = Math.round(r.calories * entry.scale);
        return icon + ' ' + kcalOne + (isCombinedSlot ? '×2' : '') + ' ккал';
      }).join(' · ');

      var slotVerb = slot === 'fruit' ? ' · ' : ' · готовим ';
      var isEaten = isCombinedSlot
        ? !!(state.eatenMeals[state.selectedDayIdx + ':lunch'] && state.eatenMeals[state.selectedDayIdx + ':dinner'])
        : !!state.eatenMeals[state.selectedDayIdx + ':' + slot];
      var isLocked = isCombinedSlot
        ? !!(state.lockedMeals[state.selectedDayIdx + ':lunch'] || state.lockedMeals[state.selectedDayIdx + ':dinner'])
        : !!state.lockedMeals[state.selectedDayIdx + ':' + slot];
      var cafeHintHtml = '';
      if (isCafeTargetSlot && !cafeCtx.isCompletedEarlierThisMonth) {
        cafeHintHtml = cafeCtx.isCompletedThisWeek
          ? '<div class="meal-card__cafe-hint meal-card__cafe-hint--done">(заменено на поход в кафе ✓)</div>'
          : '<div class="meal-card__cafe-hint">(можно заменить на поход в кафе)</div>';
      }
      html +=
        '<article class="meal-card' + (isEaten ? ' meal-card--eaten' : '') + (isCafeTargetSlot && cafeCtx.isCompletedThisWeek ? ' meal-card--cafe' : '') + '" data-open-recipe="' + escapeHtml(r.id) + '" data-open-day="' + state.selectedDayIdx + '" data-open-slot="' + slot + '">' +
          '<div class="meal-card__thumb" style="background:linear-gradient(135deg,' + grad[0] + ',' + grad[1] + ')">' +
            '<span>' + escapeHtml(r.emoji || meta.emoji) + '</span>' +
          '</div>' +
          '<div class="meal-card__body">' +
            '<span class="meal-card__slot" style="color:' + meta.color + '">' + meta.emoji + ' ' + meta.label + slotVerb + formatNum(dayCookPortions) + ' порц.</span>' +
            '<h3 class="meal-card__title">' + escapeHtml(r.title) + '</h3>' +
            cafeHintHtml +
            '<div class="meal-card__meta">' +
              '<span>' + perMealKcalStr + '</span>' +
              '<span>⏱ ' + r.timeMin + ' мин</span>' +
            '</div>' +
            batchHtml +
          '</div>' +
          '<div class="meal-card__actions">' +
            '<button type="button" class="icon-mini-btn' + (isEaten ? ' icon-mini-btn--eaten' : '') + '" data-eaten-slot="' + slot + '" title="Отметить как съеденное" aria-label="Отметить как съеденное">✓</button>' +
            '<button type="button" class="icon-mini-btn' + (isLocked ? ' icon-mini-btn--locked' : '') + '" data-lock-slot="' + slot + '" title="Закрепить блюдо при генерации" aria-label="Закрепить блюдо">' + (isLocked ? '🔒' : '🔓') + '</button>' +
            '<button type="button" class="swap-btn" data-swap-slot="' + slot + '" title="Заменить блюдо" aria-label="Заменить блюдо">↻</button>' +
          '</div>' +
        '</article>';
      if (isCafeTargetSlot && !cafeCtx.isCompletedEarlierThisMonth) {
        html += renderCafeOutingBox(cafeInfo, slot);
        cafeBoxRendered = true;
      }
    });

    if ((!isCafeDay || cafeCtx.isCompletedEarlierThisMonth) && !cafeBoxRendered) {
      var recMini = cafeInfo.recommendedCuisine;
      var entMini = cafeInfo.currentEntry;
      var targetDayShort = (PPApp.DAYS[cafeCtx.targetDayIdx] && PPApp.DAYS[cafeCtx.targetDayIdx].short) || 'Сб';
      if (cafeCtx.isCompletedEarlierThisMonth && entMini) {
        html +=
          '<div class="cafe-mini-banner cafe-mini-banner--done">' +
            '<span class="cafe-mini-banner__text">🎉 Поход в кафе в ' + escapeHtml(cafeInfo.monthLabel) + ' уже был (' + escapeHtml(entMini.date + ': ' + entMini.cuisineLabel + (entMini.dishes ? ' — ' + entMini.dishes : '')) + ') — следующая идея в следующем месяце!</span>' +
          '</div>';
      } else if (cafeInfo.isCompletedThisMonth && entMini) {
        html +=
          '<div class="cafe-mini-banner cafe-mini-banner--done">' +
            '<span class="cafe-mini-banner__text">🎉 Поход в кафе в ' + escapeHtml(cafeInfo.monthLabel) + ' уже отмечен (' + escapeHtml(entMini.cuisineLabel + (entMini.dishes ? ': ' + entMini.dishes : '')) + ') — учтем в следующем месяце!</span>' +
            '<div class="cafe-mini-banner__btns">' +
              '<button type="button" class="chip-btn chip-btn--xs" data-cafe-goto-day="' + cafeCtx.targetDayIdx + '">Показать</button>' +
            '</div>' +
          '</div>';
      } else {
        html +=
          '<div class="cafe-mini-banner">' +
            '<span class="cafe-mini-banner__text">🍽️ Поход в кафе раз в месяц (' + escapeHtml(cafeInfo.monthLabel) + '): идея — ' + escapeHtml(recMini.emoji + ' ' + recMini.label) + '.</span>' +
            '<div class="cafe-mini-banner__btns">' +
              '<button type="button" class="chip-btn chip-btn--xs" data-cafe-goto-day="' + cafeCtx.targetDayIdx + '">К ' + escapeHtml(targetDayShort) + '</button>' +
              '<button type="button" class="chip-btn chip-btn--xs" data-cafe-move-here="1">Отметить сегодня</button>' +
            '</div>' +
          '</div>';
      }
    }

    html += renderOffPlanSection(state.selectedDayIdx);

    container.innerHTML = html;
    renderWaterTracker();
    renderPlanShopping();
    updateShoppingBadge();
  }

  function renderWaterTracker() {
    var waterEl = document.getElementById('day-water-card');
    if (!waterEl) return;
    var peopleList = state.prefs.people || Planner.DEFAULT_PEOPLE;
    waterEl.innerHTML = peopleList.map(function (per) {
      var goal = Planner.calculatePersonWaterGoal(per);
      var key = state.selectedDayIdx + ':' + per.id;
      var glasses = Number(state.waterLog[key]) || 0;
      var curMl = glasses * 250;
      var pct = Math.min(100, Math.round((curMl / Math.max(1, goal.ml)) * 100));
      var icon = per.gender === 'female' ? '👩' : '👨';
      return (
        '<div class="water-row">' +
          '<div class="water-row__info">' +
            '<div class="water-row__label">' +
              '<span>💧 ' + icon + ' ' + escapeHtml(per.name) + ' · ' + glasses + '/' + goal.glasses + ' стак.</span>' +
              '<span class="water-row__ml">' + curMl + ' / ' + goal.ml + ' мл</span>' +
            '</div>' +
            '<div class="water-bar"><div class="water-bar__fill" style="width:' + pct + '%"></div></div>' +
          '</div>' +
          '<div class="water-row__controls">' +
            '<button type="button" class="water-btn" data-water-person="' + escapeHtml(per.id) + '" data-water-delta="-1" aria-label="Меньше воды">−</button>' +
            '<button type="button" class="water-btn" data-water-person="' + escapeHtml(per.id) + '" data-water-delta="1" aria-label="Добавить стакан воды">+</button>' +
          '</div>' +
        '</div>'
      );
    }).join('') +
      '<div class="water-food-note">💧 ~20% суточной жидкости уже приходит с супами, овощами, салатами и фруктами (IOM) — остальное добираем водой и напитками.</div>';
  }

  function renderPlanShopping() {
    var bodyEl = document.getElementById('plan-shopping-body');
    var countEl = document.getElementById('plan-shop-count');
    var metaEl = document.getElementById('plan-shop-meta');
    var toggleBtn = document.getElementById('btn-plan-shop-toggle');
    if (!bodyEl) return;

    var peopleList = state.prefs.people || [];
    var split = splitShoppingGroupsByStaples(getCurrentShoppingGroups());

    if (countEl) countEl.textContent = String(split.remainingActive);
    var scope = getShoppingScope();
    var cafeDeductionNote = getActiveCafeSkipSlots(scope) ? ' · учтены кафе / вне плана' : '';
    if (metaEl) metaEl.textContent = scope.label + ' · ' + peopleList.length + ' чел. (' + getPeopleSummaryText() + ') · ' + split.totalActive + ' поз.' + cafeDeductionNote;
    document.querySelectorAll('#plan-shop-horizon [data-shop-days]').forEach(function (btn) {
      btn.classList.toggle('seg-control__btn--active', Number(btn.getAttribute('data-shop-days')) === state.shopDays);
    });
    if (toggleBtn) toggleBtn.textContent = state.planShopExpanded ? 'Свернуть' : 'Показать';
    bodyEl.hidden = !state.planShopExpanded;

    if (!state.planShopExpanded) return;

    if (split.activeGroups.length === 0 && split.stapleItems.length === 0) {
      bodyEl.innerHTML = '<p style="font-size:13px;color:var(--muted);margin:0">Список покупок пуст.</p>';
      return;
    }

    var html = '';
    split.activeGroups.forEach(function (grp) {
      var sortedItems = grp.items.slice().sort(function (a, b) {
        var ca = state.shoppingChecked[a.id] ? 1 : 0;
        var cb = state.shoppingChecked[b.id] ? 1 : 0;
        return ca - cb;
      });
      html += '<div class="plan-shop-group">';
      html += '<div class="plan-shop-group__title">' + grp.emoji + ' ' + escapeHtml(grp.label) + '</div>';
      sortedItems.forEach(function (item) {
        var isChecked = !!state.shoppingChecked[item.id];
        html +=
          '<div class="shopping-item' + (isChecked ? ' shopping-item--checked' : '') + '" data-toggle-shop="' + escapeHtml(item.id) + '">' +
            '<div class="shopping-item__left">' +
              '<input type="checkbox" class="shopping-item__check"' + (isChecked ? ' checked' : '') + ' />' +
              '<span class="shopping-item__name">' + escapeHtml(item.name) + '</span>' +
            '</div>' +
            '<div class="shopping-item__right">' +
              '<span class="shopping-item__amount">' + escapeHtml(item.amountText) + '</span>' +
              (item.itemKey
                ? '<button type="button" class="staple-btn" data-toggle-staple="' + escapeHtml(item.itemKey) + '" title="Перенести в «Обычно есть дома»">🏠</button>'
                : '') +
            '</div>' +
          '</div>';
      });
      html += '</div>';
    });

    html += renderHomeStaplesBlock(split.stapleItems);
    bodyEl.innerHTML = html;
  }

  function getActiveCafeContext() {
    var now = new Date();
    var info = Planner.getMonthlyCafeRecommendation(state.cafeHistory, now);
    var weekStartYmd = Planner.getCurrentWeekStartYmd(now);
    var isCompletedThisWeek = !!(
      info.isCompletedThisMonth &&
      info.currentEntry &&
      (!info.currentEntry.date || info.currentEntry.date >= weekStartYmd)
    );
    var isCompletedEarlierThisMonth = !!(info.isCompletedThisMonth && !isCompletedThisWeek);
    var targetDayIdx = info.currentEntry
      ? info.currentEntry.dayIdx
      : (state.cafeDayOverride !== null ? state.cafeDayOverride : 5);
    return {
      info: info,
      targetDayIdx: targetDayIdx,
      weekStartYmd: weekStartYmd,
      isCompletedThisWeek: isCompletedThisWeek,
      isCompletedEarlierThisMonth: isCompletedEarlierThisMonth
    };
  }

  function renderCafeOutingBox(cafeInfo, slot) {
    var rec = cafeInfo.recommendedCuisine;
    var entry = cafeInfo.currentEntry;
    var isDone = !!(cafeInfo.isCompletedThisMonth && entry);
    var activeCuisineId = isDone
      ? (entry.cuisineId || state.cafeDraftCuisine || rec.id)
      : (state.cafeDraftCuisine || rec.id);

    var html = '<div class="cafe-outing-box' + (isDone ? ' cafe-outing-box--done' : '') + '" data-cafe-slot="' + escapeHtml(slot) + '">';
    html +=
      '<label class="cafe-outing__check-row">' +
        '<input type="checkbox" class="cafe-outing__checkbox" data-cafe-toggle="1"' + (isDone ? ' checked' : '') + ' />' +
        '<span class="cafe-outing__check-label">' +
          (isDone
            ? '🎉 Сходили в кафе (' + escapeHtml(cafeInfo.monthLabel) + ')'
            : 'Сходили в кафе вместо этого блюда (' + escapeHtml(cafeInfo.monthLabel) + ')') +
        '</span>' +
      '</label>';

    if (!isDone) {
      html +=
        '<div class="cafe-outing__rec">🍽️ Идея месяца: <strong>' + escapeHtml(rec.emoji + ' ' + rec.label) + '</strong> (' + escapeHtml(rec.examples) + ')</div>' +
        '<div class="cafe-outing__reason">🧠 ' + escapeHtml(cafeInfo.reasonText) + '</div>' +
        '<div class="cafe-outing__tip">💡 ' + escapeHtml(rec.tip) + '</div>';
    } else {
      var chips = Planner.CAFE_CUISINES.concat([{ id: 'other', label: 'Другое', emoji: '🍽️' }]);
      html += '<div class="cafe-cuisine-chips">';
      chips.forEach(function (c) {
        var shortLabel = c.label.replace(' кухня', '').replace(' / Кавказская', '').replace(' / Японская', '').replace('Домашняя / ', '');
        html +=
          '<button type="button" class="cafe-cuisine-chip' + (activeCuisineId === c.id ? ' cafe-cuisine-chip--active' : '') + '" data-cafe-cuisine="' + escapeHtml(c.id) + '">' +
            escapeHtml(c.emoji + ' ' + shortLabel) +
          '</button>';
      });
      html += '</div>';
      html +=
        '<div class="cafe-outing__form">' +
          '<input type="text" class="text-input cafe-outing__input" id="cafe-dishes-input" placeholder="Что кушали? Например: плов с ачичуком, Фо Бо, бешбармак..." value="' + escapeHtml(entry.dishes || '') + '" />' +
          '<button type="button" class="btn btn--primary btn--sm" data-cafe-save="1">Сохранить</button>' +
        '</div>';
      if (entry.dishes) {
        html +=
          '<div class="cafe-outing__saved">✓ Запомнили (' + escapeHtml(entry.cuisineLabel + ': ' + entry.dishes) + ') — учтем в следующем месяце и предложим другую кухню.</div>';
      } else {
        html +=
          '<div class="cafe-outing__pending">✍️ Напишите, что именно кушали, и нажмите «Сохранить» — программа запомнит это на следующий месяц.</div>';
      }
    }

    if (cafeInfo.allHistory && cafeInfo.allHistory.length > 0) {
      html += '<div class="cafe-history">';
      html += '<div class="cafe-history__title">📅 История походов в кафе</div>';
      cafeInfo.allHistory.slice(0, 6).forEach(function (item) {
        var cObj = Planner.getCafeCuisineById(item.cuisineId);
        html +=
          '<div class="cafe-history__row">' +
            '<span class="cafe-history__text">' +
              '<strong>' + escapeHtml(Planner.getMonthLabelRu(item.month)) + '</strong> · ' +
              escapeHtml(cObj.emoji + ' ' + item.cuisineLabel) +
              (item.dishes ? ' — ' + escapeHtml(item.dishes) : '') +
            '</span>' +
            '<button type="button" class="cafe-history__del" data-cafe-delete-month="' + escapeHtml(item.month) + '" title="Удалить запись" aria-label="Удалить запись">✕</button>' +
          '</div>';
      });
      html += '</div>';
    }

    html += '</div>';
    return html;
  }

  function renderOffPlanSection(dayIdx) {
    var mem = Planner.getMonthlyBalanceStatus(state.mealHistory, new Date());
    var weekStartYmd = Planner.getCurrentWeekStartYmd(new Date());
    var dayLogs = mem.monthLogs.filter(function (e) { return e.dayIdx === dayIdx && e.date >= weekStartYmd; });
    var earlierMonthLogs = mem.monthLogs.filter(function (e) { return e.date < weekStartYmd; });
    var levelLabels = { monthly: '1 раз в мес.', semi_monthly: '1–2 раза в мес.', regular: 'вне плана' };

    var html = '<div class="offplan-box">';
    if (dayLogs.length > 0) {
      html += '<div class="offplan-logs">';
      dayLogs.forEach(function (item) {
        var slotTxt = item.slot === 'breakfast' ? 'завтрак' : (item.slot === 'extra' ? 'дополнительно' : 'обед+ужин');
        html +=
          '<div class="offplan-log-row">' +
            '<span class="offplan-log-row__text">' +
              escapeHtml(item.emoji + ' ' + item.title) +
              ' <small>(' + slotTxt + ')</small> ' +
              '<span class="offplan-level-badge offplan-level-badge--' + escapeHtml(item.level) + '">' + (levelLabels[item.level] || 'вне плана') + '</span>' +
            '</span>' +
            '<button type="button" class="cafe-history__del" data-offplan-del="' + escapeHtml(item.id) + '" aria-label="Удалить запись">✕</button>' +
          '</div>';
      });
      html += '</div>';
    }

    html +=
      '<button type="button" class="offplan-toggle-btn" data-offplan-toggle="1">' +
        '<span>🍳 Приготовили не по плану?</span>' +
        '<span>' + (state.offPlanFormOpen ? 'Свернуть ▲' : 'Отметить ▼') + '</span>' +
      '</button>';

    if (state.offPlanFormOpen) {
      html += '<div class="offplan-form">';
      html += '<div class="offplan-presets">';
      Planner.MONTHLY_TREAT_PRESETS.forEach(function (p) {
        var active = state.offPlanDraftPreset === p.id ? ' offplan-chip--active' : '';
        html +=
          '<button type="button" class="offplan-chip' + active + '" data-offplan-preset="' + escapeHtml(p.id) + '">' +
            escapeHtml(p.emoji + ' ' + p.label) +
          '</button>';
      });
      html += '</div>';
      html +=
        '<div class="offplan-input-row">' +
          '<input type="text" id="offplan-title-input" class="text-input" placeholder="Например: эчпочмаки, бэлэш, харчо, крабовый..." />' +
          '<select id="offplan-slot-select" class="text-input offplan-slot-sel">' +
            '<option value="lunch_dinner">Вместо обеда и ужина</option>' +
            '<option value="breakfast">Вместо завтрака</option>' +
            '<option value="extra">Дополнительно</option>' +
          '</select>' +
          '<button type="button" class="btn btn--primary btn--sm" data-offplan-save="1">Сохранить</button>' +
        '</div>';
      html += '<div class="offplan-hint">🧠 ' + escapeHtml(mem.summaryText) + '</div>';
      if (earlierMonthLogs.length > 0) {
        var earlierList = earlierMonthLogs.slice(0, 5).map(function (el) { return el.emoji + ' ' + el.title; }).join(', ');
        html += '<div class="offplan-hint">📅 В этом месяце ранее: ' + escapeHtml(earlierList) + '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderDayPills(recipeMap) {
    var pillsEl = document.getElementById('day-pills');
    var todayIdx = getTodayDayIdx();
    var cafeCtx = getActiveCafeContext();
    var html = '';
    state.plan.days.forEach(function (dayPlan, idx) {
      var meta = PPApp.DAYS[idx];
      var combined = Planner.computeDayCombinedInfo(dayPlan, recipeMap, state.prefs);
      var active = idx === state.selectedDayIdx ? ' day-pill--active' : '';
      var todayCls = idx === todayIdx ? ' day-pill--today' : '';
      var cafeDot = (idx === cafeCtx.targetDayIdx && !cafeCtx.isCompletedEarlierThisMonth)
        ? ' <span class="day-pill__cafe" title="Поход в кафе раз в месяц">' + (cafeCtx.isCompletedThisWeek ? '🎉' : '🍽️') + '</span>'
        : '';
      html +=
        '<button type="button" class="day-pill' + active + todayCls + '" data-day-idx="' + idx + '">' +
          '<span>' + meta.short + cafeDot + '</span>' +
          '<span class="day-pill__kcal">' + combined.avgScore + '%</span>' +
        '</button>';
    });
    pillsEl.innerHTML = html;
  }

  function renderWeekOverview(container, recipeMap) {
    var peopleList = state.prefs.people || [];
    var weekBalances = peopleList.map(function (per) {
      return {
        person: per,
        week: Planner.computeWeekBalance(state.plan, recipeMap, state.prefs, per)
      };
    });
    var refWeek = weekBalances[0].week;
    var avgWeekScore = Math.round(weekBalances.reduce(function (s, x) { return s + x.week.avgScore; }, 0) / weekBalances.length);
    var slotNames = {
      breakfast: 'Завтрак',
      lunch: 'Обед',
      dinner: 'Ужин',
      lunch_dinner: 'Обед + ужин',
      salad: 'Салат к ужину',
      fruit: 'Фрукты',
      dessert: 'ПП-десерт'
    };

    var pc = refWeek.proteinCounts;
    var tvorogCount = 0;
    state.plan.days.forEach(function (d) {
      Object.keys(d.meals || {}).forEach(function (s) {
        var r = recipeMap[d.meals[s]];
        if (!r) return;
        var low = (r.title || '').toLowerCase();
        if (low.indexOf('творог') !== -1 || low.indexOf('сырник') !== -1 || low.indexOf('творож') !== -1) {
          tvorogCount += 1;
        }
      });
    });
    var peopleWeekBoxes = weekBalances.map(function (item) {
      var per = item.person;
      var w = item.week;
      var norm = Planner.calculatePersonNorm(per, state.prefs.balanceGoal);
      var icon = per.gender === 'female' ? '👩' : '👨';
      return (
        '<div class="summary-person-box">' +
          '<div class="summary-person-box__head">' +
            '<span>' + icon + ' ' + escapeHtml(per.name) + '</span>' +
            '<span class="summary-person-box__scale">' + w.avgScore + '%</span>' +
          '</div>' +
          '<div class="summary-person-box__kcal">' + w.avgCalories + ' <span>/ ' + norm.targetCalories + ' ккал</span></div>' +
          '<div class="summary-person-box__macros">Б ' + w.avgProtein + ' · Ж ' + w.avgFat + ' · У ' + w.avgCarbs + ' · Кл ' + w.avgFiber + ' г/д</div>' +
        '</div>'
      );
    }).join('');

    var html =
      '<div class="week-balance-card">' +
        '<div class="week-balance-card__top">' +
          '<div>' +
            '<div class="summary-card__label">Сводка недели сразу на всех</div>' +
          '</div>' +
          '<span class="summary-card__badge summary-card__badge--score">Баланс ' + avgWeekScore + '%</span>' +
        '</div>' +
        '<div class="summary-people-grid">' + peopleWeekBoxes + '</div>' +
        '<div class="macro-bar" aria-hidden="true">' +
          '<div class="macro-bar__seg macro-bar__seg--p" style="width:' + refWeek.avgProteinPct + '%"></div>' +
          '<div class="macro-bar__seg macro-bar__seg--f" style="width:' + refWeek.avgFatPct + '%"></div>' +
          '<div class="macro-bar__seg macro-bar__seg--c" style="width:' + refWeek.avgCarbsPct + '%"></div>' +
        '</div>' +
        '<div class="week-variety-row">' +
          '<span class="variety-chip' + (pc.fish >= 2 ? ' variety-chip--ok' : '') + '">🐟 Рыба (Омега-3): ' + pc.fish + '/2+</span>' +
          '<span class="variety-chip' + (refWeek.soupDays >= 1 ? ' variety-chip--ok' : '') + '">🍲 Супы: ' + (refWeek.soupDays || 0) + ' дн.</span>' +
          '<span class="variety-chip">🧀 Творог/сырники: ' + tvorogCount + '</span>' +
          '<span class="variety-chip">🍗 Птица: ' + pc.poultry + '</span>' +
          '<span class="variety-chip">🥩 Мясо: ' + pc.meat + '</span>' +
          '<span class="variety-chip">🌱 Раст.: ' + pc.plant + '</span>' +
        '</div>' +
        (function () {
          var insights = Planner.computeWeekNutritionInsights(state.plan, recipeMap);
          var g = insights.rainbow.groups;
          var mn = insights.micronutrients;
          var dots = ['green', 'red', 'orange', 'purple', 'white'].map(function (cKey) {
            return '<span class="rainbow-dot rainbow-dot--' + cKey + (g[cKey] ? ' rainbow-dot--on' : '') + '"></span>';
          }).join('');
          var weekCafeCtx = getActiveCafeContext();
          var weekCafeInfo = weekCafeCtx.info;
          var weekMem = Planner.getMonthlyBalanceStatus(state.mealHistory, new Date());
          var weekCafeChip = weekCafeInfo.isCompletedThisMonth && weekCafeInfo.currentEntry
            ? '<span class="variety-chip variety-chip--ok">🎉 Кафе (' + escapeHtml(weekCafeInfo.monthLabel) + '): ' + escapeHtml(weekCafeInfo.currentEntry.cuisineLabel) + '</span>'
            : '<span class="variety-chip">🍽️ Кафе месяца: ' + escapeHtml(weekCafeInfo.recommendedCuisine.emoji + ' ' + weekCafeInfo.recommendedCuisine.label) + '</span>';
          return (
            '<div class="week-variety-row week-variety-row--micro">' +
              '<span class="variety-chip' + (insights.rainbow.count >= 4 ? ' variety-chip--ok' : '') + '">🌈 Радуга: ' + insights.rainbow.count + '/5<span class="rainbow-dots">' + dots + '</span></span>' +
              '<span class="variety-chip' + (mn.ironDays >= 4 ? ' variety-chip--ok' : '') + '">🩸 Железо: ' + mn.ironDays + '/7 дн.</span>' +
              '<span class="variety-chip' + (mn.calciumDays >= 5 ? ' variety-chip--ok' : '') + '">🦴 Кальций: ' + mn.calciumDays + '/7 дн.</span>' +
              '<span class="variety-chip' + (mn.potassiumDays >= 6 ? ' variety-chip--ok' : '') + '">⚡ Калий: ' + mn.potassiumDays + '/7 дн.</span>' +
              '<span class="variety-chip variety-chip--ok">🔄 Ротация: память ' + Math.max(1, weekMem.weeksTracked) + '–3 нед.</span>' +
              '<span class="variety-chip' + (weekMem.heavyCount <= weekMem.monthlyLimit ? ' variety-chip--ok' : '') + '">📊 Плотных в ' + escapeHtml(weekMem.monthLabel) + ': ' + weekMem.heavyCount + '/' + weekMem.monthlyLimit + '</span>' +
              weekCafeChip +
            '</div>'
          );
        })() +
      '</div>';

    var sched = Planner.buildCookAndThawSchedule ? Planner.buildCookAndThawSchedule(state.plan, recipeMap) : { cookItems: [], thawNotes: [] };
    if (sched.cookItems.length > 0) {
      var openAttr = (state.prefs.prepDays || 1) > 1 ? ' open' : '';
      html +=
        '<details class="cook-schedule-card"' + openAttr + '>' +
          '<summary class="cook-schedule-card__head">🍳 План готовки и разморозки (' + sched.cookItems.length + ' · ' + sched.thawNotes.length + ' размороз.)</summary>' +
          '<div class="cook-schedule-list">';
      sched.cookItems.forEach(function (ci) {
        var spanTxt = ci.isBatch ? ' · на ' + pluralizeDays(ci.span) + ' (' + escapeHtml(ci.rangeLabel) + ')' : '';
        var thawHtml = ci.thawItem
          ? '<span class="cook-thaw-tag">❄️ разморозить с вечера ' + escapeHtml(ci.thawDayShort) + ': ' + escapeHtml(ci.thawItem) + '</span>'
          : '';
        html +=
          '<div class="cook-schedule-row">' +
            '<div class="cook-schedule-row__main"><strong>' + escapeHtml(ci.dayShort) + '</strong>' + spanTxt + ' — ' + escapeHtml(ci.emoji + ' ' + ci.title) + '</div>' +
            thawHtml +
          '</div>';
      });
      html += '</div></details>';
    }

    var weekCafeCtxMain = getActiveCafeContext();
    state.plan.days.forEach(function (dayPlan, idx) {
      var meta = PPApp.DAYS[idx];
      var combined = Planner.computeDayCombinedInfo(dayPlan, recipeMap, state.prefs);
      var totalScale = combined.totalScale || 1;
      var dayHeaderMeta = combined.people.map(function (entry) {
        var icon = entry.person.gender === 'female' ? '👩' : '👨';
        return icon + ' ' + entry.balance.calories;
      }).join(' · ') + ' ккал';

      html += '<div class="week-day-card">';
      html +=
        '<div class="week-day-card__head">' +
          '<span class="week-day-card__title">' + meta.label + ' (' + formatNum(totalScale) + '×)</span>' +
          '<div class="week-day-card__actions">' +
            '<span class="week-day-card__kcal">' + dayHeaderMeta + ' · ' + combined.avgScore + '%</span>' +
            '<button type="button" class="chip-btn chip-btn--xs" data-open-swap-day="' + idx + '" title="Поменять день местами">⇄</button>' +
          '</div>' +
        '</div>';

      var isWeekSameLD = !!(dayPlan.meals && dayPlan.meals.lunch && dayPlan.meals.lunch === dayPlan.meals.dinner);
      var weekCafeSlot = isWeekSameLD ? 'lunch_dinner' : 'dinner';
      Object.keys(dayPlan.meals).forEach(function (rawSlot) {
        if (isWeekSameLD && rawSlot === 'dinner') return;
        var slot = (isWeekSameLD && rawSlot === 'lunch') ? 'lunch_dinner' : rawSlot;
        var r = recipeMap[dayPlan.meals[rawSlot]];
        if (!r) return;
        var batch = Planner.getSlotBatchInfo(state.plan, idx, slot);
        var mealsPerDay = slot === 'lunch_dinner' ? 2 : 1;
        var rowScale = Math.round(totalScale * mealsPerDay * 10) / 10;
        var badge = '';
        if (slot === 'salad' && state.plan.prepDays > 1) {
          badge = '<span class="week-batch-tag week-batch-tag--fresh">свежий</span>';
        } else if (batch.isBatch) {
          badge = batch.isCookDay
            ? '<span class="week-batch-tag week-batch-tag--cook">готовим ' + formatNum(batch.span * mealsPerDay * totalScale) + ' порц.</span>'
            : '<span class="week-batch-tag week-batch-tag--reheat">с ' + escapeHtml(batch.cookDayShort) + '</span>';
        }
        if (idx === weekCafeCtxMain.targetDayIdx && slot === weekCafeSlot && !weekCafeCtxMain.isCompletedEarlierThisMonth) {
          var wkEnt = weekCafeCtxMain.info.currentEntry;
          var cafeLabel = weekCafeCtxMain.isCompletedThisWeek && wkEnt
            ? ('кафе: ' + escapeHtml(wkEnt.dishes || wkEnt.cuisineLabel))
            : 'можно в кафе';
          badge += '<span class="week-batch-tag week-batch-tag--cafe">' + cafeLabel + '</span>';
        }

        html +=
          '<div class="week-meal-row" data-open-recipe="' + escapeHtml(r.id) + '" data-open-day="' + idx + '" data-open-slot="' + slot + '">' +
            '<div class="week-meal-row__left">' +
              '<span class="week-meal-row__tag">' + (slotNames[slot] || slot) + '</span>' +
              '<span class="week-meal-row__name">' + escapeHtml(r.emoji + ' ' + r.title) + badge + '</span>' +
            '</div>' +
            '<span class="week-meal-row__kcal">' + formatNum(rowScale) + '×</span>' +
          '</div>';
      });
      html += '</div>';
    });
    container.innerHTML = html;
  }

  // ==================== RENDER: RECIPES ====================
  function renderRecipes() {
    var all = getAllRecipes();
    var q = state.searchQuery.trim().toLowerCase();

    var filtered = all.filter(function (r) {
      if (state.selectedCat !== 'all' && r.category !== state.selectedCat) return false;
      if (state.selectedTag === 'fav' && !state.favorites[r.id]) return false;
      if (state.selectedTag && state.selectedTag !== 'fav') {
        if ((r.tags || []).indexOf(state.selectedTag) === -1) return false;
      }
      if (q) {
        var hay = (r.title + ' ' + (r.description || '') + ' ' + (r.ingredients || []).map(function (i) { return i.name; }).join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    document.getElementById('recipes-count').textContent = String(filtered.length);
    var grid = document.getElementById('recipes-grid');

    if (filtered.length === 0) {
      grid.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1">' +
          '<div class="empty-state__icon">🥗</div>' +
          '<p>По этому фильтру рецепты не найдены. Попробуйте сбросить поиск или выбрать другую категорию.</p>' +
        '</div>';
      return;
    }

    var html = '';
    filtered.forEach(function (r) {
      var cat = PPApp.CATEGORIES[r.category] || { label: 'Блюдо' };
      var grad = r.gradient || ['#D1FAE5', '#10B981'];
      var isFav = !!state.favorites[r.id];
      var isDisliked = (state.prefs.dislikedRecipes || []).indexOf(r.id) !== -1;
      html +=
        '<article class="recipe-card' + (isDisliked ? ' recipe-card--disliked' : '') + '" data-open-recipe="' + escapeHtml(r.id) + '">' +
          '<div class="recipe-card__banner" style="background:linear-gradient(135deg,' + grad[0] + ',' + grad[1] + ')">' +
            '<span class="recipe-card__cat">' + escapeHtml(cat.label) + '</span>' +
            '<button type="button" class="recipe-card__fav" data-fav-id="' + escapeHtml(r.id) + '" aria-label="В избранное">' +
              (isFav ? '❤️' : '🤍') +
            '</button>' +
            '<span>' + escapeHtml(r.emoji || '🍽️') + '</span>' +
          '</div>' +
          '<div class="recipe-card__content">' +
            '<h3 class="recipe-card__title">' + escapeHtml(r.title) + '</h3>' +
            '<p class="recipe-card__desc">' + escapeHtml(r.description) + '</p>' +
            '<div class="recipe-card__stats">' +
              '<span>🔥 ' + r.calories + ' ккал</span>' +
              '<span>⏱ ' + r.timeMin + ' мин</span>' +
              '<span>Б ' + r.protein + ' · Кл ' + (r.fiber || 0) + ' г</span>' +
              (isDisliked ? '<span class="recipe-card__disliked-badge" title="Скрыто из автогенерации">👎 скрыто</span>' : '') +
            '</div>' +
          '</div>' +
        '</article>';
    });

    grid.innerHTML = html;
  }

  // ==================== RENDER: RECIPE MODAL ====================
  function openRecipeModal(recipeId, batchContext, dayIdx, slotAttr) {
    var recipeMap = getRecipeMap();
    var recipe = recipeMap[recipeId];
    if (!recipe) return;
    var modalDayIdx = (typeof dayIdx === 'number' && !isNaN(dayIdx)) ? dayIdx : state.selectedDayIdx;
    var dayPlan = state.plan && state.plan.days && state.plan.days[modalDayIdx];
    var combined = dayPlan ? Planner.computeDayCombinedInfo(dayPlan, recipeMap, state.prefs) : null;
    var combinedScale = combined ? combined.totalScale : (state.prefs.people || []).length;

    state.activeRecipeId = recipeId;
    state.activeRecipeDayIdx = modalDayIdx;
    state.activeRecipeSlot = slotAttr || null;
    state.activeRecipeDraft = null;
    state.activeSwapIngIdx = null;
    state.activeRecipeBatch = batchContext && (batchContext.isBatch || (batchContext.mealsPerDay || 1) > 1)
      ? batchContext
      : null;

    var mealsPerDay = (state.activeRecipeBatch && state.activeRecipeBatch.mealsPerDay) || 1;
    if (state.activeRecipeBatch && state.activeRecipeBatch.isCookDay && (state.activeRecipeBatch.isBatch || mealsPerDay > 1)) {
      state.activeServings = Math.round(state.activeRecipeBatch.span * mealsPerDay * combinedScale * 100) / 100;
    } else if (mealsPerDay > 1) {
      state.activeServings = Math.round(mealsPerDay * combinedScale * 100) / 100;
    } else {
      state.activeServings = combinedScale;
    }
    renderRecipeModalBody();
    openModal('modal-recipe');
  }

  function saveAdaptedRecipeDraft() {
    if (!state.activeRecipeDraft) return null;
    var saved = Object.assign({}, state.activeRecipeDraft, {
      id: 'custom_sub_' + Date.now()
    });
    delete saved._substitutions;
    state.customRecipes.unshift(saved);
    saveJson(STORAGE_KEYS.customRecipes, state.customRecipes);
    renderRecipes();
    return saved;
  }

  function renderRecipeModalBody() {
    var recipeMap = getRecipeMap();
    var baseRecipe = recipeMap[state.activeRecipeId];
    var recipe = state.activeRecipeDraft || baseRecipe;
    if (!recipe) return;
    var mult = state.activeServings;
    var peopleList = state.prefs.people || [];
    var modalDayIdx = (typeof state.activeRecipeDayIdx === 'number' && !isNaN(state.activeRecipeDayIdx))
      ? state.activeRecipeDayIdx
      : state.selectedDayIdx;
    var dayPlan = state.plan && state.plan.days && state.plan.days[modalDayIdx];
    var cat = PPApp.CATEGORIES[recipe.category] || { label: 'Блюдо' };
    var grad = recipe.gradient || ['#D1FAE5', '#10B981'];
    var isFav = !!state.favorites[recipe.id];
    var isDisliked = (state.prefs.dislikedRecipes || []).indexOf(recipe.id) !== -1;

    var dayOptions = PPApp.DAYS.map(function (d, i) {
      var sel = i === modalDayIdx ? ' selected' : '';
      return '<option value="' + i + '"' + sel + '>' + d.label + '</option>';
    }).join('');

    var defaultAssignSlot = (state.prefs.sameLunchDinner && (recipe.category === 'lunch' || recipe.category === 'dinner'))
      ? 'lunch_dinner'
      : recipe.category;
    var slotOptions = [
      { id: 'breakfast', label: 'Завтрак' },
      { id: 'lunch_dinner', label: 'Обед и ужин' },
      { id: 'lunch', label: 'Только обед' },
      { id: 'dinner', label: 'Только ужин' },
      { id: 'salad', label: 'Салат к ужину' },
      { id: 'fruit', label: 'Фрукты' },
      { id: 'dessert', label: 'ПП-десерт' }
    ].map(function (s) {
      var sel = s.id === defaultAssignSlot ? ' selected' : '';
      return '<option value="' + s.id + '"' + sel + '>' + s.label + '</option>';
    }).join('');

    var hasAnySubstitutable = false;
    var ingsHtml = (recipe.ingredients || []).map(function (ing, idx) {
      var amtStr = ing.amount > 0 && ing.unit !== 'по вкусу'
        ? formatNum(ing.amount * mult) + ' ' + ing.unit
        : 'по вкусу';
      var subs = (RecipeGenerator && RecipeGenerator.getIngredientSubstitutes)
        ? RecipeGenerator.getIngredientSubstitutes(ing, state.prefs.excludedIngredients)
        : [];
      if (subs.length > 0) hasAnySubstitutable = true;
      var isPickerOpen = state.activeSwapIngIdx === idx;
      var swapBtnHtml = subs.length > 0
        ? '<button type="button" class="ing-swap-btn' + (isPickerOpen ? ' ing-swap-btn--active' : '') + '" data-open-ing-swap="' + idx + '" title="Заменить продукт" aria-label="Заменить ' + escapeHtml(ing.name) + '">⇄</button>'
        : '';
      var pickerHtml = '';
      if (isPickerOpen) {
        var chipsHtml = subs.map(function (sub) {
          return '<button type="button" class="ing-swap-chip" data-pick-ing-sub="' + escapeHtml(sub.key) + '" data-swap-idx="' + idx + '">' + escapeHtml(sub.name) + '</button>';
        }).join('');
        pickerHtml =
          '<div class="ing-swap-picker">' +
            '<div class="ing-swap-picker__head">' +
              '<span>Заменить «' + escapeHtml(ing.name) + '» на:</span>' +
              '<button type="button" class="ing-swap-picker__close" data-close-ing-swap aria-label="Закрыть выбор замены">✕</button>' +
            '</div>' +
            '<div class="ing-swap-chips">' + chipsHtml + '</div>' +
            '<div class="ing-swap-custom">' +
              '<input type="text" id="custom-ing-swap-input" class="text-input" placeholder="Или введите свой (напр. треска)" maxlength="40" />' +
              '<button type="button" class="btn btn--soft btn--sm" data-apply-custom-sub="' + idx + '">Ок</button>' +
            '</div>' +
          '</div>';
      }
      return (
        '<li class="detail-ing-item">' +
          '<div class="detail-ing-main">' +
            '<label><input type="checkbox" /> <span>' + escapeHtml(ing.name) + '</span></label>' +
            '<div class="detail-ing-right">' +
              '<strong>' + escapeHtml(amtStr) + '</strong>' +
              swapBtnHtml +
            '</div>' +
          '</div>' +
          pickerHtml +
        '</li>'
      );
    }).join('');

    var stepsHtml = (recipe.steps || []).map(function (st) {
      return '<li>' + escapeHtml(st) + '</li>';
    }).join('');

    var combined = dayPlan ? Planner.computeDayCombinedInfo(dayPlan, recipeMap, state.prefs) : null;
    var combinedScale = combined ? combined.totalScale : peopleList.length;

    var mealsPerDay = (state.activeRecipeBatch && state.activeRecipeBatch.mealsPerDay) || 1;
    var dayPairScale = Math.round(mealsPerDay * combinedScale * 100) / 100;

    var presetChips = '';
    if (state.activeRecipeBatch && state.activeRecipeBatch.isBatch) {
      var batchTotal = Math.round(state.activeRecipeBatch.span * mealsPerDay * combinedScale * 100) / 100;
      var batchChipLabel = mealsPerDay > 1
        ? '🍳 На ' + pluralizeDays(state.activeRecipeBatch.span) + ' (обед+ужин, ' + formatNum(batchTotal) + '×)'
        : '🍳 На ' + pluralizeDays(state.activeRecipeBatch.span) + ' (' + formatNum(batchTotal) + '×)';
      presetChips +=
        '<button type="button" class="preset-chip' + (Math.abs(mult - batchTotal) < 0.01 ? ' preset-chip--active' : '') + '" data-preset-servings="' + batchTotal + '">' +
          batchChipLabel +
        '</button>';
    }

    if (mealsPerDay > 1) {
      presetChips +=
        '<button type="button" class="preset-chip' + (Math.abs(mult - dayPairScale) < 0.01 ? ' preset-chip--active' : '') + '" data-preset-servings="' + dayPairScale + '">' +
          '🍲 На обед и ужин (' + formatNum(dayPairScale) + '×)' +
        '</button>';
    }

    if (peopleList.length > 1) {
      var singleMealLabel = mealsPerDay > 1
        ? '👥 На 1 прием (' + formatNum(combinedScale) + '×)'
        : '👥 На двоих / всех (' + formatNum(combinedScale) + '×)';
      presetChips +=
        '<button type="button" class="preset-chip' + (Math.abs(mult - combinedScale) < 0.01 ? ' preset-chip--active' : '') + '" data-preset-servings="' + combinedScale + '">' +
          singleMealLabel +
        '</button>';
    }

    presetChips += peopleList.map(function (per, idx) {
      var sc = combined && combined.people[idx] ? combined.people[idx].scale : 1;
      var icon = per.gender === 'female' ? '👩' : '👨';
      return (
        '<button type="button" class="preset-chip' + (Math.abs(mult - sc) < 0.01 ? ' preset-chip--active' : '') + '" data-preset-servings="' + sc + '">' +
          icon + ' ' + escapeHtml(per.name) + ' (' + formatNum(sc) + '×)' +
        '</button>'
      );
    }).join('');

    var platingGuideHtml = '';
    if (combined && peopleList.length > 1) {
      var baseGrams = Planner.estimateRecipeWeightGrams(recipe);
      var personCards = combined.people.map(function (entry) {
        var icon = entry.person.gender === 'female' ? '👩' : '👨';
        var grams = Math.max(10, Math.round((baseGrams * entry.scale) / 5) * 5);
        var kcal = Math.round((recipe.calories || 0) * entry.scale);
        return (
          '<div class="plating-person-card">' +
            '<div class="plating-person-card__top">' +
              '<span>' + icon + ' ' + escapeHtml(entry.person.name) + '</span>' +
              '<span>~' + entry.sharePct + '%</span>' +
            '</div>' +
            '<div class="plating-person-card__grams">~' + grams + ' г</div>' +
            '<div class="plating-person-card__sub">' + kcal + ' ккал · ' + formatNum(entry.scale) + ' порц.</div>' +
          '</div>'
        );
      }).join('');
      var batchHint = mealsPerDay > 1
        ? ' <span style="font-weight:500">(за 1 прием — на обед и на ужин)</span>'
        : state.activeRecipeBatch
          ? ' <span style="font-weight:500">(за 1 прием из общей заготовки)</span>'
          : '';
      platingGuideHtml =
        '<div class="plating-guide">' +
          '<div class="plating-guide__title">🍽 Сколько положить в тарелку каждому' + batchHint + ':</div>' +
          '<div class="plating-guide__grid">' + personCards + '</div>' +
        '</div>';
    }

    var prepBannerTitle = state.activeRecipeBatch && state.activeRecipeBatch.isBatch
      ? '🍳 Заготовка на ' + pluralizeDays(state.activeRecipeBatch.span) + ' (' + escapeHtml(state.activeRecipeBatch.rangeLabel) + ')' + (mealsPerDay > 1 ? ' · обед и ужин' : '')
      : mealsPerDay > 1
        ? '🍲 Одно блюдо сразу на обед и ужин — выберите масштаб'
        : '👥 Готовим сразу на всех — выберите масштаб';

    var prepSafetyHtml = '';
    if (state.activeRecipeBatch && state.activeRecipeBatch.isBatch) {
      var safetyText = recipe.proteinType === 'fish'
        ? '🧊 Хранение: уберите в холодильник (≤4 °C) за 2 ч · рыбу лучше съесть за 1–2 дня · разморозка только в холодильнике.'
        : '🧊 Хранение: уберите в холодильник (≤4 °C) за 2 ч · безопасно хранится 2–3 дня · мясо размораживайте в холодильнике.';
      prepSafetyHtml = '<div class="prep-safety-note">' + safetyText + '</div>';
    }

    var nutritionNotesList = Planner.getRecipeNutritionNotes ? Planner.getRecipeNutritionNotes(recipe) : [];
    var nutritionNotesHtml = nutritionNotesList.length > 0
      ? '<div class="nutrition-notes">' + nutritionNotesList.map(function (nt) {
          return '<div class="nutrition-note nutrition-note--' + escapeHtml(nt.type) + '">' + nt.icon + ' ' + escapeHtml(nt.text) + '</div>';
        }).join('') + '</div>'
      : '';

    var prepBannerHtml =
      '<div class="prep-banner">' +
        '<div class="prep-banner__title">' + prepBannerTitle + '</div>' +
        '<div class="prep-banner__presets">' + presetChips + '</div>' +
        prepSafetyHtml +
      '</div>' +
      nutritionNotesHtml +
      platingGuideHtml;

    var plateBadges = '';
    if (recipe.hasVeggies) plateBadges += '<span class="plate-pill plate-pill--ok">🥬 Овощи/ягоды</span>';
    if (recipe.hasComplexCarbs) plateBadges += '<span class="plate-pill plate-pill--ok">🌾 Сложные углеводы</span>';
    if (recipe.hasHealthyFats) plateBadges += '<span class="plate-pill plate-pill--ok">🫒 Полезные жиры</span>';
    if (recipe.fiber) plateBadges += '<span class="plate-pill plate-pill--ok">🌿 Клетчатка ' + formatNum((recipe.fiber || 0) * mult) + ' г</span>';

    var cookToolbarHtml =
      '<div class="cook-toolbar">' +
        '<button type="button" class="cook-btn' + (state.wakeLockEnabled ? ' cook-btn--active' : '') + '" id="btn-wake-lock">' +
          (state.wakeLockEnabled ? '☀️ Экран не гаснет' : '☀️ Не гасить экран') +
        '</button>' +
        '<button type="button" class="cook-btn" id="btn-cook-timer" data-default-min="' + (recipe.timeMin || 10) + '" data-recipe-title="' + escapeHtml(recipe.title) + '">' +
          '⏱ Таймер ' + (recipe.timeMin || 10) + ' мин' +
        '</button>' +
        '<button type="button" class="cook-btn" id="btn-cook-timer-reset" hidden title="Сбросить таймер">✕</button>' +
      '</div>';

    var adaptBannerHtml = '';
    if (state.activeRecipeDraft) {
      var subsSummary = (state.activeRecipeDraft._substitutions || []).map(function (s) {
        return escapeHtml(s.from) + ' → ' + escapeHtml(s.to);
      }).join(', ');
      var adaptButtons = state.activeRecipeSlot
        ? '<button type="button" class="btn btn--primary btn--sm" id="btn-adapt-apply-plan">✅ Применить в плане</button>' +
          '<button type="button" class="btn btn--soft btn--sm" id="btn-adapt-save-only">💾 В сборник</button>' +
          '<button type="button" class="btn btn--soft btn--sm" id="btn-adapt-reset">↩ Сбросить</button>'
        : '<button type="button" class="btn btn--primary btn--sm" id="btn-adapt-save-only">💾 Сохранить в сборник</button>' +
          '<button type="button" class="btn btn--soft btn--sm" id="btn-adapt-reset">↩ Сбросить</button>';
      adaptBannerHtml =
        '<div class="adapt-banner">' +
          '<div class="adapt-banner__title">✨ Рецепт адаптирован: ' + subsSummary + '</div>' +
          '<div class="adapt-banner__actions">' + adaptButtons + '</div>' +
        '</div>';
    }

    var body = document.getElementById('modal-recipe-body');
    body.innerHTML =
      '<div class="detail-hero" style="background:linear-gradient(135deg,' + grad[0] + ',' + grad[1] + ')">' +
        '<div class="detail-hero__emoji">' + escapeHtml(recipe.emoji || '🍽️') + '</div>' +
        '<div>' +
          '<span class="recipe-card__cat" style="position:static;display:inline-block">' + escapeHtml(cat.label) + '</span>' +
          '<h2 id="modal-recipe-title" class="detail-hero__title">' + escapeHtml(recipe.title) + '</h2>' +
          '<div class="detail-hero__meta">⏱ ' + recipe.timeMin + ' мин · ' + escapeHtml(recipe.description) + '</div>' +
        '</div>' +
      '</div>' +

      (plateBadges ? '<div class="detail-plates">' + plateBadges + '</div>' : '') +
      adaptBannerHtml +
      prepBannerHtml +
      cookToolbarHtml +

      '<div class="detail-actions">' +
        '<div class="stepper">' +
          '<button type="button" class="stepper__btn" id="btn-servings-minus" aria-label="Меньше порций">−</button>' +
          '<span class="stepper__val">' + formatNum(mult) + ' порц.</span>' +
          '<button type="button" class="stepper__btn" id="btn-servings-plus" aria-label="Больше порций">+</button>' +
        '</div>' +
        '<button type="button" class="btn btn--soft btn--sm" id="btn-modal-fav">' +
          (isFav ? '❤️ В избранном' : '🤍 В избранное') +
        '</button>' +
        '<button type="button" class="btn btn--soft btn--sm' + (isDisliked ? ' btn--disliked-active' : '') + '" id="btn-modal-dislike">' +
          (isDisliked ? '👎 Скрыто' : '👎 Не предлагать') +
        '</button>' +
      '</div>' +

      '<div class="detail-kbju">' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + Math.round(recipe.calories * mult) + '</span><span class="detail-kbju__lbl">ккал (' + formatNum(mult) + ' порц.)</span></div>' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + formatNum(recipe.protein * mult) + ' г</span><span class="detail-kbju__lbl">Белки</span></div>' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + formatNum(recipe.fat * mult) + ' г</span><span class="detail-kbju__lbl">Жиры</span></div>' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + formatNum(recipe.carbs * mult) + ' г</span><span class="detail-kbju__lbl">Углеводы</span></div>' +
      '</div>' +

      '<h3 class="detail-section-title">Ингредиенты (на ' + formatNum(mult) + ' порц.)' +
        (hasAnySubstitutable ? '<span class="detail-section-hint">Нажмите ⇄ чтобы заменить продукт</span>' : '') +
      '</h3>' +
      '<ul class="detail-ingredients">' + ingsHtml + '</ul>' +

      '<h3 class="detail-section-title">Приготовление</h3>' +
      '<ol class="detail-steps">' + stepsHtml + '</ol>' +

      '<div class="assign-box">' +
        '<strong style="font-size:14px">Поставить в план на неделю</strong>' +
        '<div class="assign-box__row">' +
          '<select id="assign-day-select" class="text-input">' + dayOptions + '</select>' +
          '<select id="assign-slot-select" class="text-input">' + slotOptions + '</select>' +
          '<button type="button" class="btn btn--primary btn--sm" id="btn-assign-meal">Выбрать</button>' +
        '</div>' +
      '</div>';

    updateTimerDisplays();
    updateWakeLockButton();
  }

  // ==================== RENDER: SHOPPING LIST ====================
  function getShoppingScope() {
    var days = Number(state.shopDays) || 7;
    if (days === 14) {
      return { dayIndices: null, multiplier: 2, label: 'На 2 недели (14 дн.)', textScope: 'на 2 недели' };
    }
    if (days !== 2 && days !== 3) {
      return { dayIndices: null, multiplier: 1, label: 'На 7 дней', textScope: 'на неделю' };
    }
    var indices = [];
    var names = [];
    var start = state.selectedDayIdx || 0;
    for (var i = 0; i < days; i++) {
      var idx = (start + i) % 7;
      indices.push(idx);
      names.push(PPApp.DAYS[idx] ? PPApp.DAYS[idx].short : String(idx + 1));
    }
    var rangeStr = names[0] + '–' + names[names.length - 1];
    return {
      dayIndices: indices,
      multiplier: 1,
      label: rangeStr + ' (' + pluralizeDays(days) + ')',
      textScope: 'на ' + rangeStr + ' (' + pluralizeDays(days) + ')'
    };
  }

  function getActiveCafeSkipSlots(scope) {
    if (!scope || scope.multiplier !== 1) return null;
    var skip = {};
    var hasAny = false;
    var weekStartYmd = Planner.getCurrentWeekStartYmd(new Date());
    var cafeCtx = getActiveCafeContext();
    if (cafeCtx.info.isCompletedThisMonth && cafeCtx.info.currentEntry) {
      var ce = cafeCtx.info.currentEntry;
      var cafeThisWeek = !ce.date || ce.date >= weekStartYmd;
      if (cafeThisWeek && (!Array.isArray(scope.dayIndices) || scope.dayIndices.indexOf(ce.dayIdx) !== -1)) {
        if (ce.slot === 'lunch_dinner') {
          skip[ce.dayIdx + ':lunch'] = true;
          skip[ce.dayIdx + ':dinner'] = true;
        } else {
          skip[ce.dayIdx + ':' + (ce.slot || 'dinner')] = true;
        }
        hasAny = true;
      }
    }
    var mem = Planner.getMonthlyBalanceStatus(state.mealHistory, new Date());
    mem.monthLogs.forEach(function (ol) {
      if (!ol || ol.slot === 'extra') return;
      if (ol.date && ol.date < weekStartYmd) return;
      if (Array.isArray(scope.dayIndices) && scope.dayIndices.indexOf(ol.dayIdx) === -1) return;
      if (ol.slot === 'lunch_dinner') {
        skip[ol.dayIdx + ':lunch'] = true;
        skip[ol.dayIdx + ':dinner'] = true;
      } else {
        skip[ol.dayIdx + ':' + ol.slot] = true;
      }
      hasAny = true;
    });
    return hasAny ? skip : null;
  }

  function getCurrentShoppingGroups() {
    ensurePlan();
    var scope = getShoppingScope();
    var skipSlots = getActiveCafeSkipSlots(scope);
    return Planner.buildShoppingList(
      state.plan,
      getRecipeMap(),
      state.shoppingManual,
      state.prefs.people,
      state.prefs,
      { dayIndices: scope.dayIndices, multiplier: scope.multiplier, smartRounding: true, skipSlots: skipSlots }
    );
  }

  function splitShoppingGroupsByStaples(groups) {
    var activeGroups = [];
    var stapleItems = [];
    var totalActive = 0;
    var checkedActive = 0;
    var remainingActive = 0;

    (groups || []).forEach(function (grp) {
      var activeItems = [];
      (grp.items || []).forEach(function (it) {
        if (!it.isManual && it.itemKey && state.homeStaples[it.itemKey]) {
          stapleItems.push(it);
        } else {
          activeItems.push(it);
          totalActive += 1;
          if (state.shoppingChecked[it.id]) checkedActive += 1;
          else remainingActive += 1;
        }
      });
      if (activeItems.length > 0) {
        activeGroups.push(Object.assign({}, grp, { items: activeItems }));
      }
    });

    return {
      activeGroups: activeGroups,
      stapleItems: stapleItems,
      totalActive: totalActive,
      checkedActive: checkedActive,
      remainingActive: remainingActive
    };
  }

  function renderHomeStaplesBlock(stapleItems) {
    if (!stapleItems || stapleItems.length === 0) return '';
    var rows = '';
    if (state.homeStaplesExpanded) {
      rows = '<div style="margin-top:8px">' + stapleItems.map(function (item) {
        return (
          '<div class="shopping-item">' +
            '<div class="shopping-item__left">' +
              '<span class="shopping-item__name">' + escapeHtml(item.name) + '</span>' +
            '</div>' +
            '<div class="shopping-item__right">' +
              '<span class="shopping-item__amount">' + escapeHtml(item.amountText) + '</span>' +
              '<button type="button" class="staple-btn staple-btn--active" data-toggle-staple="' + escapeHtml(item.itemKey) + '" title="Вернуть в основной список покупок">↩</button>' +
            '</div>' +
          '</div>'
        );
      }).join('') + '</div>';
    }
    return (
      '<div class="staples-block">' +
        '<button type="button" class="staples-toggle" data-toggle-staples-box>' +
          '<span>🏠 Проверить дома (убрано из покупок: ' + stapleItems.length + ')</span>' +
          '<span>' + (state.homeStaplesExpanded ? '▲' : '▼') + '</span>' +
        '</button>' +
        rows +
      '</div>'
    );
  }

  function toggleHomeStaple(itemKey) {
    var k = String(itemKey || '').trim().toLowerCase();
    if (!k) return;
    if (state.homeStaples[k]) {
      delete state.homeStaples[k];
      showToast('Возвращено в список покупок 🛒');
    } else {
      state.homeStaples[k] = true;
      showToast('Перенесено в «Проверить дома» 🏠');
    }
    saveJson(STORAGE_KEYS.homeStaples, state.homeStaples);
    renderPlanShopping();
    if (state.tab === 'shopping') renderShopping();
    updateShoppingBadge();
  }

  function updateShoppingBadge() {
    var split = splitShoppingGroupsByStaples(getCurrentShoppingGroups());
    var badge = document.getElementById('nav-shopping-badge');
    if (badge) {
      badge.textContent = String(split.remainingActive);
      badge.hidden = split.remainingActive === 0;
    }
  }

  function renderShopping() {
    var peopleList = state.prefs.people || [];
    var scope = getShoppingScope();
    var subEl = document.getElementById('shopping-subtitle');
    if (subEl) {
      var cafeNoteShop = getActiveCafeSkipSlots(scope) ? ' · учтены кафе / вне плана' : '';
      subEl.textContent = scope.label + ' · ' + peopleList.length + ' чел. (' + getPeopleSummaryText() + ')' + cafeNoteShop;
    }
    document.querySelectorAll('#shopping-horizon-bar [data-shop-days]').forEach(function (btn) {
      btn.classList.toggle('seg-control__btn--active', Number(btn.getAttribute('data-shop-days')) === state.shopDays);
    });

    var split = splitShoppingGroupsByStaples(getCurrentShoppingGroups());

    document.getElementById('shopping-progress-text').textContent = 'Куплено ' + split.checkedActive + ' из ' + split.totalActive;
    document.getElementById('shopping-progress-bar').style.width = (split.totalActive > 0 ? Math.round((split.checkedActive / split.totalActive) * 100) : 0) + '%';
    updateShoppingBadge();

    var container = document.getElementById('shopping-groups');
    if (split.activeGroups.length === 0 && split.stapleItems.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">🛒</div>' +
          '<p>Список пуст. Сгенерируйте план питания на неделю или добавьте продукты вручную.</p>' +
        '</div>';
      return;
    }

    var html = '';
    split.activeGroups.forEach(function (grp) {
      var sortedItems = grp.items.slice().sort(function (a, b) {
        var ca = state.shoppingChecked[a.id] ? 1 : 0;
        var cb = state.shoppingChecked[b.id] ? 1 : 0;
        return ca - cb;
      });
      html += '<div class="shopping-group">';
      html += '<h3 class="shopping-group__title"><span>' + grp.emoji + '</span> ' + escapeHtml(grp.label) + '</h3>';
      sortedItems.forEach(function (item) {
        var isChecked = !!state.shoppingChecked[item.id];
        html +=
          '<div class="shopping-item' + (isChecked ? ' shopping-item--checked' : '') + '" data-toggle-shop="' + escapeHtml(item.id) + '">' +
            '<div class="shopping-item__left">' +
              '<input type="checkbox" class="shopping-item__check"' + (isChecked ? ' checked' : '') + ' />' +
              '<span class="shopping-item__name">' + escapeHtml(item.name) + '</span>' +
            '</div>' +
            '<div class="shopping-item__right">' +
              '<span class="shopping-item__amount">' + escapeHtml(item.amountText) + '</span>' +
              (item.itemKey
                ? '<button type="button" class="staple-btn" data-toggle-staple="' + escapeHtml(item.itemKey) + '" title="Перенести в «Обычно есть дома»">🏠</button>'
                : '') +
              (item.isManual
                ? '<button type="button" class="shopping-item__del" data-del-manual="' + escapeHtml(item.manualId) + '" aria-label="Удалить">✕</button>'
                : '') +
            '</div>' +
          '</div>';
      });
      html += '</div>';
    });

    html += renderHomeStaplesBlock(split.stapleItems);
    container.innerHTML = html;
  }

  function updateSeasonSelectLabels() {
    var active = Planner.getActiveSeason('auto');
    var meta = (Planner.SEASONS && Planner.SEASONS[active]) || { emoji: '❄️', label: 'Зима' };
    var autoLabel = '🌍 Авто (сейчас: ' + meta.emoji + ' ' + meta.label + ')';
    ['setting-season', 'modal-season-select'].forEach(function (id) {
      var sel = document.getElementById(id);
      if (sel && sel.options && sel.options[0]) {
        sel.options[0].textContent = autoLabel;
      }
    });
  }

  // ==================== RENDER: SETTINGS & PHONE URL ====================
  function renderSettings() {
    updateSeasonSelectLabels();
    document.getElementById('setting-goal').value = state.prefs.balanceGoal || 'balance';
    renderPeopleSummaryList('settings-people-summary', document.getElementById('setting-goal').value);
    document.getElementById('setting-prep-days').value = String(state.prefs.prepDays || 1);
    document.getElementById('setting-season').value = state.prefs.season || 'auto';
    document.getElementById('setting-same-lunch-dinner').checked = state.prefs.sameLunchDinner !== false;
    document.getElementById('setting-prep-all').checked = !!state.prefs.prepAllMeals;
    document.getElementById('setting-include-salad').checked = state.prefs.includeDinnerSalad !== false;
    document.getElementById('setting-include-fruits').checked = state.prefs.includeFruits !== false;
    document.getElementById('setting-vegetarian').checked = !!state.prefs.vegetarian;
    document.getElementById('setting-dairy-free').checked = !!state.prefs.dairyFree;
    document.getElementById('setting-quick').checked = !!state.prefs.quickOnly;
    var themeSel = document.getElementById('setting-theme');
    if (themeSel) themeSel.value = state.theme || 'auto';
    var verEl = document.getElementById('app-version-label');
    if (verEl) verEl.textContent = APP_VERSION;
    renderExcludedControls();
    renderDislikedControls();
    renderWeightTracker();
    updatePhoneUrlDisplays();
  }

  function renderDislikedControls() {
    var wrap = document.getElementById('settings-disliked-wrap');
    var chipsEl = document.getElementById('settings-disliked-chips');
    if (!wrap || !chipsEl) return;
    var list = state.prefs.dislikedRecipes || [];
    if (list.length === 0) {
      wrap.hidden = true;
      chipsEl.innerHTML = '';
      return;
    }
    var rMap = getRecipeMap();
    wrap.hidden = false;
    chipsEl.innerHTML = list.map(function (id) {
      var title = rMap[id] ? rMap[id].title : id;
      return '<button type="button" class="excluded-chip" data-remove-disliked="' + escapeHtml(id) + '">👎 ' + escapeHtml(title) + ' ✕</button>';
    }).join('');
  }

  function renderWeightTracker() {
    var body = document.getElementById('weight-tracker-body');
    if (!body) return;
    var people = state.prefs.people || [];
    body.innerHTML = people.map(function (per) {
      var entries = Array.isArray(state.weightLog[per.id]) ? state.weightLog[per.id] : [];
      var icon = per.gender === 'female' ? '👩' : '👨';
      var norm = Planner.calculatePersonNorm(per, state.prefs.balanceGoal);
      var maxWaist = per.gender === 'female' ? 88 : 102;
      var deltaHtml = '';
      if (entries.length >= 2) {
        var diff = Math.round((entries[0].weightKg - entries[entries.length - 1].weightKg) * 10) / 10;
        var sign = diff > 0 ? '+' : '';
        var cls = diff < 0 ? ' weight-delta-badge--down' : (diff > 0 ? ' weight-delta-badge--up' : '');
        deltaHtml = '<span class="weight-delta-badge' + cls + '">' + sign + diff + ' кг</span>';
      }
      var latestWaist = entries.find(function (e) { return e.waistCm > 0; });
      var waistHint = latestWaist
        ? ('Талия: ' + latestWaist.waistCm + ' см ' + (latestWaist.waistCm < maxWaist ? '✓' : '⚠️'))
        : ('Норма талии: <' + maxWaist + ' см');
      var histHtml = '';
      if (entries.length > 0) {
        histHtml = '<div class="weight-history">' + entries.slice(0, 5).map(function (en, idx) {
          return (
            '<div class="weight-history__row">' +
              '<span>' + escapeHtml(en.date) + ' · <strong>' + en.weightKg + ' кг</strong>' + (en.waistCm > 0 ? ' · талия ' + en.waistCm + ' см' : '') + '</span>' +
              '<button type="button" class="cafe-history__del" data-wt-del="' + escapeHtml(per.id) + ':' + idx + '" aria-label="Удалить">✕</button>' +
            '</div>'
          );
        }).join('') + '</div>';
      }
      return (
        '<div class="weight-person-card" data-wt-person="' + escapeHtml(per.id) + '">' +
          '<div class="weight-person-card__head">' +
            '<span><strong>' + icon + ' ' + escapeHtml(per.name) + '</strong> · ' + per.weightKg + ' кг (' + norm.targetCalories + ' ккал)</span>' +
            deltaHtml +
          '</div>' +
          '<div class="weight-person-card__sub">' + waistHint + '</div>' +
          '<div class="weight-form-row">' +
            '<input type="number" step="0.1" min="35" max="200" class="text-input" data-wt-weight placeholder="Вес, кг" value="' + escapeHtml(String(per.weightKg)) + '" />' +
            '<input type="number" step="0.5" min="45" max="170" class="text-input" data-wt-waist placeholder="Талия, см" value="' + (latestWaist ? escapeHtml(String(latestWaist.waistCm)) : '') + '" />' +
            '<button type="button" class="btn btn--primary btn--sm" data-wt-save="' + escapeHtml(per.id) + '">Записать</button>' +
          '</div>' +
          histHtml +
        '</div>'
      );
    }).join('');
  }

  function syncPrefsModal() {
    updateSeasonSelectLabels();
    document.getElementById('modal-goal-select').value = state.prefs.balanceGoal || 'balance';
    renderPeopleSummaryList('modal-prefs-people-summary', document.getElementById('modal-goal-select').value);
    document.getElementById('modal-prep-select').value = String(state.prefs.prepDays || 1);
    document.getElementById('modal-season-select').value = state.prefs.season || 'auto';
    document.getElementById('modal-same-lunch-dinner').checked = state.prefs.sameLunchDinner !== false;
    document.getElementById('modal-prep-all').checked = !!state.prefs.prepAllMeals;
    document.getElementById('modal-include-salad').checked = state.prefs.includeDinnerSalad !== false;
    document.getElementById('modal-include-fruits').checked = state.prefs.includeFruits !== false;
    document.getElementById('modal-vegetarian').checked = !!state.prefs.vegetarian;
    document.getElementById('modal-dairy-free').checked = !!state.prefs.dairyFree;
    document.getElementById('modal-quick').checked = !!state.prefs.quickOnly;
    renderExcludedControls();
  }

  function renderExcludedControls() {
    var list = state.prefs.excludedIngredients || [];
    ['settings', 'modal'].forEach(function (prefix) {
      var chipsEl = document.getElementById(prefix + '-excluded-chips');
      var presetsEl = document.getElementById(prefix + '-excluded-presets');
      if (chipsEl) {
        chipsEl.innerHTML = list.length === 0
          ? '<span style="font-size:12px;color:var(--muted)">Ничего не исключено.</span>'
          : list.map(function (term) {
              return '<button type="button" class="excluded-chip" data-remove-excl="' + escapeHtml(term) + '">🚫 ' + escapeHtml(term) + ' ✕</button>';
            }).join('');
      }
      if (presetsEl) {
        presetsEl.innerHTML = EXCLUDED_PRESETS.map(function (name) {
          var low = name.toLowerCase();
          var active = list.indexOf(low) !== -1;
          return (
            '<button type="button" class="excluded-preset-btn' + (active ? ' excluded-preset-btn--active' : '') + '" data-toggle-excl="' + escapeHtml(low) + '">' +
              (active ? '✓ ' : '+ ') + escapeHtml(name) +
            '</button>'
          );
        }).join('');
      }
    });
  }

  function setExcludedIngredients(nextList) {
    state.prefs = Planner.normalizePrefs(Object.assign({}, state.prefs, { excludedIngredients: nextList }));
    saveJson(STORAGE_KEYS.prefs, state.prefs);
    renderExcludedControls();
  }

  function addExcludedTerms(rawStr) {
    var parts = String(rawStr || '').split(/[,\n;]+/).map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    if (parts.length === 0) return;
    setExcludedIngredients((state.prefs.excludedIngredients || []).concat(parts));
  }

  function toggleExcludedTerm(term) {
    var low = String(term || '').trim().toLowerCase();
    if (!low) return;
    var cur = (state.prefs.excludedIngredients || []).slice();
    var idx = cur.indexOf(low);
    if (idx !== -1) cur.splice(idx, 1);
    else cur.push(low);
    setExcludedIngredients(cur);
  }

  function openSwapDayModal(dayIdx) {
    state.swapSourceDayIdx = Number(dayIdx) || 0;
    var srcMeta = PPApp.DAYS[state.swapSourceDayIdx] || { label: 'День' };
    var subEl = document.getElementById('modal-swap-day-sub');
    var gridEl = document.getElementById('swap-day-grid');
    if (subEl) subEl.textContent = 'Поменять «' + srcMeta.label + '» местами с днем:';
    if (gridEl && state.plan && Array.isArray(state.plan.days)) {
      var recipeMap = getRecipeMap();
      gridEl.innerHTML = PPApp.DAYS.map(function (d, idx) {
        var dayPlan = state.plan.days[idx];
        var lunchR = dayPlan && dayPlan.meals && recipeMap[dayPlan.meals.lunch];
        var dinnerR = dayPlan && dayPlan.meals && recipeMap[dayPlan.meals.dinner];
        var previewList = [lunchR && lunchR.title, (dinnerR && (!lunchR || dinnerR.id !== lunchR.id)) ? dinnerR.title : ''];
        var preview = previewList.filter(Boolean).join(' · ');
        return (
          '<button type="button" class="swap-day-btn" data-swap-with-day="' + idx + '"' + (idx === state.swapSourceDayIdx ? ' disabled' : '') + '>' +
            escapeHtml(d.label) +
            '<small>' + escapeHtml(idx === state.swapSourceDayIdx ? 'Текущий день' : (preview || 'Меню дня')) + '</small>' +
          '</button>'
        );
      }).join('');
    }
    openModal('modal-swap-day');
  }

  function updatePhoneUrlDisplays() {
    var fullAppUrl = location.origin + location.pathname.replace(/index\.html$/, '');
    var fallbackText = location.protocol.startsWith('http')
      ? fullAppUrl
      : 'Запустите start-phone.bat на компьютере';
    var urlText = state.phoneUrl || fallbackText;
    var el1 = document.getElementById('settings-phone-url');
    var el2 = document.getElementById('modal-phone-url');
    if (el1) el1.textContent = urlText;
    if (el2) el2.textContent = urlText;
    if (location.protocol === 'https:') {
      document.querySelectorAll('.phone-url-box__label').forEach(function (lbl) {
        lbl.textContent = 'Постоянная ссылка на приложение (HTTPS):';
      });
    }
  }

  function getShareBaseUrl() {
    if (state.phoneUrl) return state.phoneUrl.replace(/\/$/, '') + '/';
    if (location.protocol.startsWith('http')) {
      return location.origin + location.pathname.replace(/index\.html$/, '');
    }
    return 'https://rpavlova606-rgb.github.io/pp-meal-planner/';
  }

  function tryImportFromUrlHash() {
    var h = location.hash || '';
    if (h.indexOf('#sync=') !== 0) return false;
    var decoded = Planner.decodeSyncPayload(h);
    if (!decoded) return false;

    var recipeMap = getRecipeMap();
    var replacedCustom = 0;
    decoded.plan.days.forEach(function (day) {
      if (!day || !day.meals) return;
      if (decoded.prefs.sameLunchDinner && day.meals.lunch && day.meals.lunch === day.meals.dinner && !recipeMap[day.meals.lunch]) {
        var ldPool = PPApp.DEFAULT_RECIPES.filter(function (r) { return r.category === 'lunch'; });
        if (ldPool.length > 0) {
          day.meals.lunch = ldPool[0].id;
          day.meals.dinner = ldPool[0].id;
          replacedCustom += 1;
        }
      }
      Object.keys(day.meals).forEach(function (slot) {
        var rid = day.meals[slot];
        if (rid && !recipeMap[rid]) {
          var pool = PPApp.DEFAULT_RECIPES.filter(function (r) { return r.category === slot; });
          if (pool.length > 0) {
            day.meals[slot] = pool[0].id;
            replacedCustom += 1;
          }
        }
      });
    });

    state.prefs = decoded.prefs;
    state.plan = decoded.plan;
    state.lockedMeals = decoded.lockedMeals || {};
    if (Array.isArray(decoded.cafeHistory) && decoded.cafeHistory.length > 0) {
      decoded.cafeHistory.forEach(function (entry) {
        state.cafeHistory = Planner.upsertMonthlyCafeEntry(state.cafeHistory, entry);
      });
      saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
    }
    state.eatenMeals = {};
    state.shoppingChecked = {};
    saveJson(STORAGE_KEYS.prefs, state.prefs);
    saveJson(STORAGE_KEYS.plan, state.plan);
    saveJson(STORAGE_KEYS.lockedMeals, state.lockedMeals);
    saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
    saveJson(STORAGE_KEYS.shoppingChecked, state.shoppingChecked);
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) {
      // Ignore file:// history errors
    }
    renderPlan();
    renderSettings();
    showToast(
      replacedCustom > 0
        ? 'Загружено меню партнёра 👥 (личные рецепты заменены на похожие из базы)'
        : 'Загружено общее меню партнёра! 👥'
    );
    return true;
  }

  function detectPhoneNetworkUrl() {
    if (location.protocol !== 'http:') return;
    fetch('/api/network-info')
      .then(function (res) {
        if (!res.ok) throw new Error('no network info');
        return res.json();
      })
      .then(function (data) {
        if (data && data.url) {
          state.phoneUrl = data.url;
          updatePhoneUrlDisplays();
        }
      })
      .catch(function () {
        // Static hosting: location.origin + pathname already works on phone
      });
  }

  var deferredInstallPrompt = null;

  function setupPwaInstall() {
    var topBtn = document.getElementById('btn-pwa-install');
    var modalBtn = document.getElementById('btn-modal-pwa-install');
    var phoneBtn = document.getElementById('btn-open-phone');
    var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;

    if (isStandalone) {
      if (phoneBtn) phoneBtn.hidden = true;
      if (topBtn) topBtn.hidden = true;
      if (modalBtn) modalBtn.hidden = true;
      return;
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (topBtn) topBtn.hidden = false;
      if (modalBtn) modalBtn.hidden = false;
    });

    function triggerInstall() {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          showToast('Приложение устанавливается на экран Домой!');
        }
        deferredInstallPrompt = null;
        if (topBtn) topBtn.hidden = true;
        if (modalBtn) modalBtn.hidden = true;
      }).catch(function () {
        deferredInstallPrompt = null;
      });
    }

    if (topBtn) topBtn.addEventListener('click', triggerInstall);
    if (modalBtn) modalBtn.addEventListener('click', triggerInstall);

    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      if (topBtn) topBtn.hidden = true;
      if (modalBtn) modalBtn.hidden = true;
      if (phoneBtn) phoneBtn.hidden = true;
      showToast('Приложение установлено на экран Домой!');
    });
  }

  // ==================== ACTIONS ====================
  function regeneratePlan(newPrefs, customToast) {
    if (newPrefs) {
      state.prefs = Planner.normalizePrefs(newPrefs);
      saveJson(STORAGE_KEYS.prefs, state.prefs);
    }
    if (state.plan && Array.isArray(state.plan.days)) {
      state.mealHistory = Planner.recordPlanToHistory(state.mealHistory, state.plan);
      saveJson(STORAGE_KEYS.mealHistory, state.mealHistory);
    }
    state.plan = Planner.generateWeeklyPlan(getAllRecipes(), state.prefs, {
      prevPlan: state.plan,
      lockedMeals: state.lockedMeals,
      mealHistory: state.mealHistory
    });
    saveJson(STORAGE_KEYS.plan, state.plan);
    state.shoppingChecked = {};
    saveJson(STORAGE_KEYS.shoppingChecked, state.shoppingChecked);
    state.eatenMeals = {};
    saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
    state.planShopExpanded = true;
    renderPlan();
    if (state.tab === 'shopping') renderShopping();

    var totalItems = 0;
    getCurrentShoppingGroups().forEach(function (g) { totalItems += g.items.length; });
    var lockedCount = Object.keys(state.lockedMeals).filter(function (k) { return state.lockedMeals[k]; }).length;
    var lockNote = lockedCount > 0 ? ' (сохранено 🔒: ' + lockedCount + ')' : '';

    if (customToast) {
      showToast(customToast);
    } else if (state.plan.relaxedCategories && state.plan.relaxedCategories.length > 0) {
      showToast('План и список покупок (' + totalItems + ' поз.) обновлены' + lockNote);
    } else {
      showToast('План на 7 дней и список покупок (' + totalItems + ' поз.) готовы' + lockNote + '!');
    }
  }

  function updatePeopleCount(nextPeople) {
    var clamped = Math.max(1, Math.min(6, nextPeople));
    if (clamped === state.prefs.peopleCount) return;
    state.prefs = Planner.normalizePrefs(Object.assign({}, state.prefs, { peopleCount: clamped }));
    saveJson(STORAGE_KEYS.prefs, state.prefs);
    if (state.plan) {
      state.plan.peopleCount = clamped;
      saveJson(STORAGE_KEYS.plan, state.plan);
    }
    renderPlan();
    if (state.tab === 'shopping') renderShopping();
    showToast('Расчет продуктов и порций: на ' + clamped + ' чел.');
  }

  function toggleFavorite(recipeId) {
    if (state.favorites[recipeId]) {
      delete state.favorites[recipeId];
    } else {
      state.favorites[recipeId] = true;
    }
    saveJson(STORAGE_KEYS.favorites, state.favorites);
    if (state.tab === 'recipes') renderRecipes();
    if (!document.getElementById('modal-recipe').hidden && state.activeRecipeId === recipeId) {
      renderRecipeModalBody();
    }
  }

  function toggleDislikedRecipe(recipeId) {
    if (!recipeId) return;
    var cur = Array.isArray(state.prefs.dislikedRecipes) ? state.prefs.dislikedRecipes.slice() : [];
    var idx = cur.indexOf(recipeId);
    var added = false;
    if (idx !== -1) {
      cur.splice(idx, 1);
    } else {
      cur.push(recipeId);
      added = true;
    }
    state.prefs = Planner.normalizePrefs(Object.assign({}, state.prefs, { dislikedRecipes: cur }));
    saveJson(STORAGE_KEYS.prefs, state.prefs);
    if (state.tab === 'recipes') renderRecipes();
    renderSettings();
    var swappedOut = false;
    var modalEl = document.getElementById('modal-recipe');
    if (added && modalEl && !modalEl.hidden && state.activeRecipeSlot && typeof state.activeRecipeDayIdx === 'number') {
      var sDay = state.activeRecipeDayIdx;
      var sSlot = state.activeRecipeSlot;
      var batch = Planner.getSlotBatchInfo(state.plan, sDay, sSlot);
      var locked = false;
      for (var ld = batch.startDay; ld <= batch.endDay; ld++) {
        if (sSlot === 'lunch_dinner') {
          if (state.lockedMeals[ld + ':lunch'] || state.lockedMeals[ld + ':dinner']) { locked = true; break; }
        } else if (state.lockedMeals[ld + ':' + sSlot]) {
          locked = true;
          break;
        }
      }
      var curDay = state.plan && state.plan.days && state.plan.days[sDay];
      var curId = curDay && curDay.meals
        ? (sSlot === 'lunch_dinner' ? curDay.meals.lunch : curDay.meals[sSlot])
        : null;
      if (!locked && curId === recipeId) {
        state.plan = Planner.swapMeal(state.plan, sDay, sSlot, getAllRecipes(), state.prefs);
        for (var ed = batch.startDay; ed <= batch.endDay; ed++) {
          if (sSlot === 'lunch_dinner') {
            delete state.eatenMeals[ed + ':lunch'];
            delete state.eatenMeals[ed + ':dinner'];
          } else {
            delete state.eatenMeals[ed + ':' + sSlot];
          }
        }
        saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
        saveJson(STORAGE_KEYS.plan, state.plan);
        closeModal('modal-recipe');
        renderPlan();
        swappedOut = true;
      }
    }
    if (!swappedOut && modalEl && !modalEl.hidden && state.activeRecipeId === recipeId) {
      renderRecipeModalBody();
    }
    showToast(
      swappedOut
        ? 'Блюдо скрыто 👎 и сразу заменено в плане!'
        : (added ? 'Блюдо скрыто из автогенерации 👎 (вернуть можно в Настройках)' : 'Блюдо снова участвует в генерации меню ✓')
    );
  }

  // ==================== FRIDGE GENERATOR ====================
  function getCombinedDayScale() {
    var recipeMap = getRecipeMap();
    var dayPlan = state.plan && state.plan.days && state.plan.days[state.selectedDayIdx];
    if (!dayPlan) return (state.prefs.people || []).length || 1;
    return Planner.computeDayCombinedInfo(dayPlan, recipeMap, state.prefs).totalScale;
  }

  function openFridgeModal() {
    state.fridge.servings = getCombinedDayScale();
    renderFridgeChips();
    renderFridgeResult();
    openModal('modal-fridge-gen');
  }

  function addFridgeIngredients(rawStr) {
    var parts = String(rawStr || '').split(/[,\n;]+/);
    var added = false;
    parts.forEach(function (part) {
      var clean = part.trim();
      if (!clean) return;
      var norm = clean.toLowerCase();
      var exists = state.fridge.ingredients.some(function (x) { return x.toLowerCase() === norm; });
      if (!exists) {
        state.fridge.ingredients.push(clean);
        added = true;
      }
    });
    if (added) {
      state.fridge.variant = 0;
      renderFridgeChips();
    }
  }

  function renderFridgeChips() {
    var countEl = document.getElementById('fridge-selected-count');
    var clearBtn = document.getElementById('btn-fridge-clear');
    var selectedBox = document.getElementById('fridge-selected-chips');
    var quickBox = document.getElementById('fridge-quick-chips');
    var list = state.fridge.ingredients;

    if (countEl) countEl.textContent = String(list.length);
    if (clearBtn) clearBtn.hidden = list.length === 0;

    if (selectedBox) {
      if (list.length === 0) {
        selectedBox.innerHTML = '<span class="fridge-chips-empty">Пока ничего не выбрано. Нажмите на продукты ниже или введите свои.</span>';
      } else {
        selectedBox.innerHTML = list.map(function (item, idx) {
          return (
            '<span class="fridge-chip">' +
              '<span>' + escapeHtml(item) + '</span>' +
              '<button type="button" class="fridge-chip__del" data-remove-fridge="' + idx + '" aria-label="Удалить">✕</button>' +
            '</span>'
          );
        }).join('');
      }
    }

    if (quickBox && RecipeGenerator) {
      var selectedLower = list.map(function (x) { return x.toLowerCase(); });
      quickBox.innerHTML = RecipeGenerator.QUICK_INGREDIENTS.map(function (grp) {
        var chips = grp.items.map(function (name) {
          var isSel = selectedLower.indexOf(name.toLowerCase()) !== -1;
          return (
            '<button type="button" class="quick-chip' + (isSel ? ' quick-chip--selected' : '') + '" data-quick-ing="' + escapeHtml(name) + '">' +
              (isSel ? '✓ ' : '+ ') + escapeHtml(name) +
            '</button>'
          );
        }).join('');
        return '<div><div class="quick-group__title">' + escapeHtml(grp.group) + '</div><div class="quick-group__list">' + chips + '</div></div>';
      }).join('');
    }
  }

  function runFridgeGeneration(nextVariant) {
    if (!RecipeGenerator) return;
    if (state.fridge.ingredients.length === 0) {
      showToast('Сначала добавьте хотя бы 1–2 продукта');
      return;
    }
    state.fridge.category = document.getElementById('fridge-category').value;
    state.fridge.style = document.getElementById('fridge-style').value;
    if (typeof nextVariant === 'number') {
      state.fridge.variant = nextVariant;
    }
    state.fridge.servings = getCombinedDayScale();
    var gen = RecipeGenerator.generateRecipeOptions(state.fridge.ingredients, {
      category: state.fridge.category,
      style: state.fridge.style,
      variant: state.fridge.variant,
      excludedIngredients: state.prefs.excludedIngredients
    });
    state.fridge.options = gen.options || [];
    state.fridge.parsedItems = gen.parsedItems || [];
    state.fridge.selectedOptionIdx = 0;
    if (state.fridge.options.length === 0) {
      showToast('Выбранные продукты находятся в списке исключений 🚫');
    }
    renderFridgeResult();
  }

  function getSelectedFridgeOption() {
    if (!state.fridge.options || state.fridge.options.length === 0) return null;
    return state.fridge.options[state.fridge.selectedOptionIdx] || state.fridge.options[0];
  }

  function saveGeneratedRecipeIfNeeded() {
    var opt = getSelectedFridgeOption();
    if (!opt || !opt.recipe) return null;
    if (!state.fridge.savedIds[opt.id]) {
      state.customRecipes.unshift(opt.recipe);
      saveJson(STORAGE_KEYS.customRecipes, state.customRecipes);
      state.fridge.savedIds[opt.id] = true;
      renderRecipes();
    }
    return opt.recipe;
  }

  function renderFridgeResult() {
    var box = document.getElementById('fridge-result');
    if (!box) return;
    var options = state.fridge.options || [];
    var opt = getSelectedFridgeOption();
    if (!opt || !opt.recipe) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    var r = opt.recipe;
    var mult = state.fridge.servings || 1;
    var cat = PPApp.CATEGORIES[r.category] || { label: 'Блюдо' };
    var grad = r.gradient || ['#A7F3D0', '#059669'];
    var isSaved = !!state.fridge.savedIds[opt.id];

    var optionsListHtml =
      '<div class="gen-options-head">Найдено рецептов на выбор: ' + options.length + '</div>' +
      '<div class="gen-options-list">' +
        options.map(function (item, idx) {
          var oCat = PPApp.CATEGORIES[item.recipe.category] || { label: 'Блюдо' };
          var active = idx === state.fridge.selectedOptionIdx ? ' gen-option-card--active' : '';
          return (
            '<button type="button" class="gen-option-card' + active + '" data-select-gen-opt="' + idx + '">' +
              '<span class="gen-option-card__emoji">' + escapeHtml(item.recipe.emoji) + '</span>' +
              '<div class="gen-option-card__body">' +
                '<div class="gen-option-card__title">' + escapeHtml(item.recipe.title) + '</div>' +
                '<div class="gen-option-card__meta">' + escapeHtml(oCat.label) + ' · ' + item.recipe.timeMin + ' мин · ' + item.usedNames.length + ' из ' + item.totalSelected + ' прод.</div>' +
              '</div>' +
              '<span class="gen-option-card__kcal">' + item.recipe.calories + ' ккал</span>' +
            '</button>'
          );
        }).join('') +
      '</div>';

    var plateBadges = '';
    if (r.hasVeggies) plateBadges += '<span class="plate-pill plate-pill--ok">🥬 Овощи/фрукты</span>';
    if (r.hasComplexCarbs) plateBadges += '<span class="plate-pill plate-pill--ok">🌾 Сложные угл.</span>';
    if (r.hasHealthyFats) plateBadges += '<span class="plate-pill plate-pill--ok">🫒 Полезные жиры</span>';
    if (r.fiber) plateBadges += '<span class="plate-pill plate-pill--ok">🌿 Клетчатка ' + formatNum(r.fiber * mult) + ' г</span>';

    var notesHtml = '';
    if (opt.missingPillars && opt.missingPillars.length > 0) {
      notesHtml =
        '<div class="gen-notes">' +
          '<strong>💡 Как сделать блюдо еще сбалансированнее:</strong>' +
          '<ul>' + opt.missingPillars.map(function (m) { return '<li>' + escapeHtml(m) + '</li>'; }).join('') + '</ul>' +
        '</div>';
    }

    var ingsHtml = r.ingredients.map(function (ing) {
      var amt = ing.amount > 0 && ing.unit !== 'по вкусу' ? formatNum(ing.amount * mult) + ' ' + ing.unit : 'по вкусу';
      return '<li><span>' + escapeHtml(ing.name) + '</span><strong>' + escapeHtml(amt) + '</strong></li>';
    }).join('');

    var stepsHtml = r.steps.map(function (st) {
      return '<li>' + escapeHtml(st) + '</li>';
    }).join('');

    var dayOptions = PPApp.DAYS.map(function (d, i) {
      return '<option value="' + i + '"' + (i === state.selectedDayIdx ? ' selected' : '') + '>' + d.label + '</option>';
    }).join('');

    var defaultFridgeSlot = (state.prefs.sameLunchDinner && (r.category === 'lunch' || r.category === 'dinner'))
      ? 'lunch_dinner'
      : r.category;
    var slotOptions = [
      { id: 'breakfast', label: 'Завтрак' },
      { id: 'lunch_dinner', label: 'Обед и ужин' },
      { id: 'lunch', label: 'Только обед' },
      { id: 'dinner', label: 'Только ужин' },
      { id: 'salad', label: 'Салат к ужину' },
      { id: 'fruit', label: 'Фрукты' },
      { id: 'dessert', label: 'ПП-десерт' }
    ].map(function (s) {
      return '<option value="' + s.id + '"' + (s.id === defaultFridgeSlot ? ' selected' : '') + '>' + s.label + '</option>';
    }).join('');

    var matches = RecipeGenerator.findMatchingExistingRecipes(state.fridge.parsedItems, getAllRecipes(), state.prefs.excludedIngredients);
    var matchesHtml = '';
    if (matches.length > 0) {
      matchesHtml =
        '<div class="match-list">' +
          '<h4 class="detail-section-title" style="margin:6px 0 2px">📖 Похожие рецепты из сборника</h4>' +
          matches.map(function (m) {
            return (
              '<div class="match-mini-card" data-open-existing="' + escapeHtml(m.recipe.id) + '">' +
                '<div>' +
                  '<div class="match-mini-card__title">' + escapeHtml(m.recipe.emoji + ' ' + m.recipe.title) + '</div>' +
                  '<div class="match-mini-card__sub">Совпало: ' + escapeHtml(m.matchedNames.join(', ')) + '</div>' +
                '</div>' +
                '<span class="week-meal-row__kcal">' + m.recipe.calories + ' ккал ›</span>' +
              '</div>'
            );
          }).join('') +
        '</div>';
    }

    box.hidden = false;
    box.innerHTML =
      optionsListHtml +
      '<div class="detail-hero" style="background:linear-gradient(135deg,' + grad[0] + ',' + grad[1] + ')">' +
        '<div class="detail-hero__emoji">' + escapeHtml(r.emoji) + '</div>' +
        '<div>' +
          '<span class="recipe-card__cat" style="position:static;display:inline-block">' + escapeHtml(cat.label) + '</span>' +
          '<h3 class="detail-hero__title">' + escapeHtml(r.title) + '</h3>' +
          '<div class="detail-hero__meta">⏱ ' + r.timeMin + ' мин · ' + pluralizePortions(mult) + '</div>' +
        '</div>' +
      '</div>' +

      (plateBadges ? '<div class="detail-plates">' + plateBadges + '</div>' : '') +
      notesHtml +

      '<div class="detail-kbju">' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + Math.round(r.calories * mult) + '</span><span class="detail-kbju__lbl">ккал</span></div>' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + formatNum(r.protein * mult) + ' г</span><span class="detail-kbju__lbl">Белки</span></div>' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + formatNum(r.fat * mult) + ' г</span><span class="detail-kbju__lbl">Жиры</span></div>' +
        '<div class="detail-kbju__item"><span class="detail-kbju__num">' + formatNum(r.carbs * mult) + ' г</span><span class="detail-kbju__lbl">Углеводы</span></div>' +
      '</div>' +

      '<h4 class="detail-section-title">Ингредиенты (на ' + pluralizePortions(mult) + ')</h4>' +
      '<ul class="detail-ingredients">' + ingsHtml + '</ul>' +

      '<h4 class="detail-section-title">Как приготовить</h4>' +
      '<ol class="detail-steps">' + stepsHtml + '</ol>' +

      '<div class="gen-actions-row">' +
        '<button type="button" class="btn btn--soft btn--sm btn--grow" id="btn-fridge-alt">🎲 Другие варианты</button>' +
        '<button type="button" class="btn btn--primary btn--sm btn--grow" id="btn-fridge-save">' +
          (isSaved ? '✓ Сохранено' : '💾 В сборник') +
        '</button>' +
      '</div>' +

      '<div class="assign-box">' +
        '<strong style="font-size:14px">Поставить этот рецепт в план</strong>' +
        '<div class="assign-box__row">' +
          '<select id="fridge-assign-day" class="text-input">' + dayOptions + '</select>' +
          '<select id="fridge-assign-slot" class="text-input">' + slotOptions + '</select>' +
          '<button type="button" class="btn btn--primary btn--sm" id="btn-fridge-assign">В план</button>' +
        '</div>' +
      '</div>' +
      matchesHtml;
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    document.querySelectorAll('.bottom-nav__item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    document.querySelectorAll('[data-plan-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.planMode = btn.getAttribute('data-plan-mode');
        renderPlan();
      });
    });

    document.getElementById('plan-people-tabs').addEventListener('click', function (e) {
      var tab = e.target.closest('[data-edit-person-quick]');
      if (!tab) return;
      openPeopleModal();
    });

    document.getElementById('btn-edit-people').addEventListener('click', openPeopleModal);
    document.getElementById('btn-settings-edit-people').addEventListener('click', openPeopleModal);
    document.getElementById('btn-prefs-edit-people').addEventListener('click', function () {
      closeModal('modal-prefs');
      openPeopleModal();
    });

    document.getElementById('people-editor-list').addEventListener('input', function (e) {
      var card = e.target.closest('[data-person-idx]');
      if (!card) return;
      var idx = Number(card.getAttribute('data-person-idx'));
      var field = e.target.getAttribute('data-pfield');
      if (!field || !state.draftPeople[idx]) return;
      var val = e.target.value;
      if (field === 'heightCm' || field === 'weightKg' || field === 'age') {
        state.draftPeople[idx][field] = Number(val) || 0;
      } else {
        state.draftPeople[idx][field] = val;
      }
      var norm = Planner.calculatePersonNorm(state.draftPeople[idx], state.prefs.balanceGoal);
      var prev = document.getElementById('person-norm-preview-' + idx);
      if (prev) {
        prev.textContent = 'Норма: ' + norm.targetCalories + ' ккал · Б ' + norm.proteinG + ' / Ж ' + norm.fatG + ' / У ' + norm.carbsG + ' г · Кл ' + norm.fiberTarget + ' г';
      }
    });

    document.getElementById('people-editor-list').addEventListener('click', function (e) {
      var delBtn = e.target.closest('[data-del-person]');
      if (!delBtn || state.draftPeople.length <= 1) return;
      var idx = Number(delBtn.getAttribute('data-del-person'));
      state.draftPeople.splice(idx, 1);
      renderPeopleEditor();
    });

    document.getElementById('btn-add-person').addEventListener('click', function () {
      if (state.draftPeople.length >= 6) return;
      var isEven = state.draftPeople.length % 2 === 1;
      state.draftPeople.push({
        id: 'person_' + Date.now(),
        name: isEven ? 'Женщина ' + (state.draftPeople.length + 1) : 'Мужчина ' + (state.draftPeople.length + 1),
        gender: isEven ? 'female' : 'male',
        heightCm: isEven ? 165 : 180,
        weightKg: isEven ? 58 : 75,
        age: 30,
        activity: 'light'
      });
      renderPeopleEditor();
    });

    document.getElementById('btn-save-people').addEventListener('click', function () {
      var nextPrefs = Object.assign({}, state.prefs, { people: state.draftPeople });
      closeModal('modal-people');
      regeneratePlan(nextPrefs, 'Параметры сохранены — меню и покупки пересчитаны!');
      if (state.tab === 'settings') renderSettings();
    });

    document.querySelectorAll('[data-prep-days]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var prepDays = Number(btn.getAttribute('data-prep-days'));
        if (prepDays === state.prefs.prepDays) return;
        var nextPrefs = Object.assign({}, state.prefs, { prepDays: prepDays });
        var msg = prepDays === 1
          ? 'План перестроен: свежее меню на каждый день'
          : 'План перестроен: готовка на ' + pluralizeDays(prepDays) + ' вперед';
        regeneratePlan(nextPrefs, msg);
      });
    });

    document.querySelectorAll('[data-same-ld]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextSame = btn.getAttribute('data-same-ld') === '1';
        if (nextSame === !!state.prefs.sameLunchDinner) return;
        var nextPrefs = Object.assign({}, state.prefs, { sameLunchDinner: nextSame });
        var msg = nextSame
          ? 'Обед и ужин теперь — одно блюдо 🍲'
          : 'Обед и ужин теперь — разные блюда 🥗🌙';
        regeneratePlan(nextPrefs, msg);
      });
    });

    document.getElementById('btn-generate-week').addEventListener('click', function () {
      regeneratePlan();
    });

    document.getElementById('btn-copy-plan').addEventListener('click', function () {
      var cpCafeCtx = getActiveCafeContext();
      var curCafe = cpCafeCtx.isCompletedThisWeek ? cpCafeCtx.info.currentEntry : null;
      var text = Planner.formatPlanAsText(state.plan, getRecipeMap(), state.prefs.people, state.prefs, curCafe);
      copyToClipboard(text, 'План питания скопирован!');
    });

    document.getElementById('btn-share-plan').addEventListener('click', function () {
      var shCafeCtx = getActiveCafeContext();
      var curCafe = shCafeCtx.isCompletedThisWeek ? shCafeCtx.info.currentEntry : null;
      var text = Planner.formatPlanAsText(state.plan, getRecipeMap(), state.prefs.people, state.prefs, curCafe);
      shareOrCopy('Сбалансированное меню на неделю', text, 'План скопирован для отправки!');
    });

    document.getElementById('btn-swap-day-open').addEventListener('click', function () {
      openSwapDayModal(state.selectedDayIdx);
    });

    document.getElementById('day-eaten-summary').addEventListener('click', function (e) {
      if (!e.target.closest('[data-reset-day-eaten]')) return;
      var prefix = state.selectedDayIdx + ':';
      Object.keys(state.eatenMeals).forEach(function (k) {
        if (k.indexOf(prefix) === 0) delete state.eatenMeals[k];
      });
      saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
      renderPlan();
      showToast('Отметки за день сброшены');
    });

    document.getElementById('day-water-card').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-water-delta]');
      if (!btn) return;
      var personId = btn.getAttribute('data-water-person');
      var delta = Number(btn.getAttribute('data-water-delta')) || 0;
      var key = state.selectedDayIdx + ':' + personId;
      var cur = Number(state.waterLog[key]) || 0;
      var next = Math.max(0, Math.min(20, cur + delta));
      state.waterLog[key] = next;
      saveJson(STORAGE_KEYS.waterLog, state.waterLog);
      renderWaterTracker();
    });

    document.getElementById('btn-open-prefs').addEventListener('click', function () {
      syncPrefsModal();
      openModal('modal-prefs');
    });

    document.getElementById('modal-goal-select').addEventListener('change', function (e) {
      renderPeopleSummaryList('modal-prefs-people-summary', e.target.value);
    });

    document.getElementById('btn-modal-generate').addEventListener('click', function () {
      var prefs = Object.assign({}, state.prefs, {
        balanceGoal: document.getElementById('modal-goal-select').value,
        prepDays: Number(document.getElementById('modal-prep-select').value),
        season: document.getElementById('modal-season-select').value,
        sameLunchDinner: document.getElementById('modal-same-lunch-dinner').checked,
        prepAllMeals: document.getElementById('modal-prep-all').checked,
        includeDinnerSalad: document.getElementById('modal-include-salad').checked,
        includeFruits: document.getElementById('modal-include-fruits').checked,
        vegetarian: document.getElementById('modal-vegetarian').checked,
        dairyFree: document.getElementById('modal-dairy-free').checked,
        quickOnly: document.getElementById('modal-quick').checked
      });
      closeModal('modal-prefs');
      regeneratePlan(prefs);
    });

    document.getElementById('day-pills').addEventListener('click', function (e) {
      var pill = e.target.closest('[data-day-idx]');
      if (!pill) return;
      state.selectedDayIdx = Number(pill.getAttribute('data-day-idx'));
      renderPlan();
    });

    document.getElementById('plan-meals-container').addEventListener('click', function (e) {
      var cafeGotoBtn = e.target.closest('[data-cafe-goto-day]');
      if (cafeGotoBtn) {
        state.selectedDayIdx = Number(cafeGotoBtn.getAttribute('data-cafe-goto-day'));
        renderPlan();
        return;
      }
      var cafeMoveBtn = e.target.closest('[data-cafe-move-here]');
      if (cafeMoveBtn) {
        state.cafeDayOverride = state.selectedDayIdx;
        renderPlan();
        showToast('Поход в кафе перенесен на этот день 🍽️');
        return;
      }
      var cafeCuisineBtn = e.target.closest('[data-cafe-cuisine]');
      if (cafeCuisineBtn) {
        var cId = cafeCuisineBtn.getAttribute('data-cafe-cuisine');
        state.cafeDraftCuisine = cId;
        var cCtx = getActiveCafeContext();
        if (cCtx.info.isCompletedThisMonth) {
          var curInput = document.getElementById('cafe-dishes-input');
          var curDishes = curInput ? curInput.value.trim() : ((cCtx.info.currentEntry && cCtx.info.currentEntry.dishes) || '');
          state.cafeHistory = Planner.upsertMonthlyCafeEntry(state.cafeHistory, {
            month: cCtx.info.monthKey,
            dayIdx: state.selectedDayIdx,
            slot: cCtx.info.currentEntry ? cCtx.info.currentEntry.slot : 'lunch_dinner',
            cuisineId: cId,
            dishes: curDishes
          });
          saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
        }
        renderPlan();
        return;
      }
      var cafeSaveBtn = e.target.closest('[data-cafe-save]');
      if (cafeSaveBtn) {
        var dishesEl = document.getElementById('cafe-dishes-input');
        var dishesText = dishesEl ? dishesEl.value.trim() : '';
        var saveCtx = getActiveCafeContext();
        var boxEl = cafeSaveBtn.closest('[data-cafe-slot]');
        var saveSlot = boxEl ? boxEl.getAttribute('data-cafe-slot') : 'lunch_dinner';
        var detected = Planner.detectCuisineIdFromText(dishesText);
        var chosenCuisine = detected || state.cafeDraftCuisine || (saveCtx.info.currentEntry && saveCtx.info.currentEntry.cuisineId) || saveCtx.info.recommendedCuisine.id;
        state.cafeHistory = Planner.upsertMonthlyCafeEntry(state.cafeHistory, {
          month: saveCtx.info.monthKey,
          dayIdx: state.selectedDayIdx,
          slot: saveSlot,
          cuisineId: chosenCuisine,
          dishes: dishesText
        });
        state.cafeDraftCuisine = chosenCuisine;
        saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
        renderPlan();
        showToast('Запомнили поход в кафе! Учтем в следующем месяце 🎉');
        return;
      }
      var cafeDelBtn = e.target.closest('[data-cafe-delete-month]');
      if (cafeDelBtn) {
        var delMonth = cafeDelBtn.getAttribute('data-cafe-delete-month');
        state.cafeHistory = Planner.removeMonthlyCafeEntry(state.cafeHistory, delMonth);
        saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
        renderPlan();
        showToast('Запись о кафе удалена');
        return;
      }
      if (e.target.closest('.cafe-outing-box')) {
        return;
      }
      var offToggleBtn = e.target.closest('[data-offplan-toggle]');
      if (offToggleBtn) {
        state.offPlanFormOpen = !state.offPlanFormOpen;
        renderPlan();
        if (state.offPlanFormOpen) {
          var opIn = document.getElementById('offplan-title-input');
          if (opIn) opIn.focus();
        }
        return;
      }
      var offPresetBtn = e.target.closest('[data-offplan-preset]');
      if (offPresetBtn) {
        var pid = offPresetBtn.getAttribute('data-offplan-preset');
        state.offPlanDraftPreset = pid;
        var found = Planner.MONTHLY_TREAT_PRESETS.find(function (x) { return x.id === pid; });
        document.querySelectorAll('.offplan-chip').forEach(function (ch) {
          ch.classList.toggle('offplan-chip--active', ch.getAttribute('data-offplan-preset') === pid);
        });
        var titleEl = document.getElementById('offplan-title-input');
        if (titleEl && found) {
          titleEl.value = found.label;
          titleEl.focus();
        }
        return;
      }
      var offSaveBtn = e.target.closest('[data-offplan-save]');
      if (offSaveBtn) {
        var opTitleEl = document.getElementById('offplan-title-input');
        var opSlotEl = document.getElementById('offplan-slot-select');
        var opTitle = opTitleEl ? opTitleEl.value.trim() : '';
        if (!opTitle) {
          showToast('Напишите название блюда или выберите из списка');
          return;
        }
        var opSlot = opSlotEl ? opSlotEl.value : 'lunch_dinner';
        var draftPreset = state.offPlanDraftPreset || '';
        if (draftPreset) {
          var matchedPr = Planner.MONTHLY_TREAT_PRESETS.find(function (x) { return x.id === draftPreset; });
          if (!matchedPr || matchedPr.label.toLowerCase() !== opTitle.toLowerCase()) {
            draftPreset = '';
          }
        }
        state.mealHistory = Planner.addOffPlanLog(state.mealHistory, {
          dayIdx: state.selectedDayIdx,
          slot: opSlot,
          title: opTitle,
          presetId: draftPreset
        });
        saveJson(STORAGE_KEYS.mealHistory, state.mealHistory);
        state.offPlanFormOpen = false;
        state.offPlanDraftPreset = '';
        renderPlan();
        if (state.tab === 'shopping') renderShopping();
        showToast('Запомнили! Учтем при следующей генерации и в балансе месяца 🍳');
        return;
      }
      var offDelBtn = e.target.closest('[data-offplan-del]');
      if (offDelBtn) {
        state.mealHistory = Planner.removeOffPlanLog(state.mealHistory, offDelBtn.getAttribute('data-offplan-del'));
        saveJson(STORAGE_KEYS.mealHistory, state.mealHistory);
        renderPlan();
        if (state.tab === 'shopping') renderShopping();
        showToast('Запись удалена');
        return;
      }
      if (e.target.closest('.offplan-box')) {
        return;
      }
      var openSwapDayBtn = e.target.closest('[data-open-swap-day]');
      if (openSwapDayBtn) {
        openSwapDayModal(Number(openSwapDayBtn.getAttribute('data-open-swap-day')));
        return;
      }
      var eatenBtn = e.target.closest('[data-eaten-slot]');
      if (eatenBtn) {
        e.stopPropagation();
        var eSlot = eatenBtn.getAttribute('data-eaten-slot');
        if (eSlot === 'lunch_dinner') {
          var lEaten = !!state.eatenMeals[state.selectedDayIdx + ':lunch'];
          var dEaten = !!state.eatenMeals[state.selectedDayIdx + ':dinner'];
          if (lEaten && dEaten) {
            delete state.eatenMeals[state.selectedDayIdx + ':lunch'];
            delete state.eatenMeals[state.selectedDayIdx + ':dinner'];
          } else {
            state.eatenMeals[state.selectedDayIdx + ':lunch'] = true;
            state.eatenMeals[state.selectedDayIdx + ':dinner'] = true;
          }
        } else {
          var eKey = state.selectedDayIdx + ':' + eSlot;
          if (state.eatenMeals[eKey]) delete state.eatenMeals[eKey];
          else state.eatenMeals[eKey] = true;
        }
        saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
        renderPlan();
        return;
      }
      var lockBtn = e.target.closest('[data-lock-slot]');
      if (lockBtn) {
        e.stopPropagation();
        var lSlot = lockBtn.getAttribute('data-lock-slot');
        var lockBatch = Planner.getSlotBatchInfo(state.plan, state.selectedDayIdx, lSlot);
        var anyLocked = false;
        for (var lkd = lockBatch.startDay; lkd <= lockBatch.endDay; lkd++) {
          if (lSlot === 'lunch_dinner') {
            if (state.lockedMeals[lkd + ':lunch'] || state.lockedMeals[lkd + ':dinner']) {
              anyLocked = true;
              break;
            }
          } else if (state.lockedMeals[lkd + ':' + lSlot]) {
            anyLocked = true;
            break;
          }
        }
        for (var lb = lockBatch.startDay; lb <= lockBatch.endDay; lb++) {
          if (lSlot === 'lunch_dinner') {
            if (anyLocked) {
              delete state.lockedMeals[lb + ':lunch'];
              delete state.lockedMeals[lb + ':dinner'];
            } else {
              state.lockedMeals[lb + ':lunch'] = true;
              state.lockedMeals[lb + ':dinner'] = true;
            }
          } else if (anyLocked) {
            delete state.lockedMeals[lb + ':' + lSlot];
          } else {
            state.lockedMeals[lb + ':' + lSlot] = true;
          }
        }
        showToast(anyLocked ? 'Замок снят 🔓' : 'Блюдо закреплено 🔒 — сохранится при обновлении недели');
        saveJson(STORAGE_KEYS.lockedMeals, state.lockedMeals);
        renderPlan();
        return;
      }
      var swapBtn = e.target.closest('[data-swap-slot]');
      if (swapBtn) {
        e.stopPropagation();
        var slot = swapBtn.getAttribute('data-swap-slot');
        var batch = Planner.getSlotBatchInfo(state.plan, state.selectedDayIdx, slot);
        var isSlotLocked = false;
        for (var sd = batch.startDay; sd <= batch.endDay; sd++) {
          if (slot === 'lunch_dinner') {
            if (state.lockedMeals[sd + ':lunch'] || state.lockedMeals[sd + ':dinner']) {
              isSlotLocked = true;
              break;
            }
          } else if (state.lockedMeals[sd + ':' + slot]) {
            isSlotLocked = true;
            break;
          }
        }
        if (isSlotLocked) {
          showToast('Блюдо закреплено 🔒 — сначала снимите замок');
          return;
        }
        state.plan = Planner.swapMeal(state.plan, state.selectedDayIdx, slot, getAllRecipes(), state.prefs);
        for (var bd = batch.startDay; bd <= batch.endDay; bd++) {
          if (slot === 'lunch_dinner') {
            delete state.eatenMeals[bd + ':lunch'];
            delete state.eatenMeals[bd + ':dinner'];
          } else {
            delete state.eatenMeals[bd + ':' + slot];
          }
        }
        saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
        saveJson(STORAGE_KEYS.plan, state.plan);
        renderPlan();
        if (batch.isBatch) {
          showToast('Блюдо заменено на ' + batch.rangeLabel + ' (' + pluralizeDays(batch.span) + ')');
        } else {
          showToast('Блюдо заменено');
        }
        return;
      }
      var card = e.target.closest('[data-open-recipe]');
      if (card) {
        var rId = card.getAttribute('data-open-recipe');
        var dayAttr = card.getAttribute('data-open-day');
        var slotAttr = card.getAttribute('data-open-slot');
        var dayIdxNum = dayAttr !== null ? Number(dayAttr) : state.selectedDayIdx;
        var batchCtx = null;
        if (dayAttr !== null && slotAttr) {
          batchCtx = Planner.getSlotBatchInfo(state.plan, dayIdxNum, slotAttr);
        }
        openRecipeModal(rId, batchCtx, dayIdxNum, slotAttr);
      }
    });

    document.getElementById('plan-meals-container').addEventListener('change', function (e) {
      if (!e.target || !e.target.matches('[data-cafe-toggle]')) return;
      var chCtx = getActiveCafeContext();
      var box = e.target.closest('[data-cafe-slot]');
      var chSlot = box ? box.getAttribute('data-cafe-slot') : 'lunch_dinner';
      if (e.target.checked) {
        var initCuisine = state.cafeDraftCuisine || chCtx.info.recommendedCuisine.id;
        state.cafeHistory = Planner.upsertMonthlyCafeEntry(state.cafeHistory, {
          month: chCtx.info.monthKey,
          dayIdx: state.selectedDayIdx,
          slot: chSlot,
          cuisineId: initCuisine,
          dishes: ''
        });
        saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
        renderPlan();
        var nextInput = document.getElementById('cafe-dishes-input');
        if (nextInput) nextInput.focus();
      } else {
        state.cafeHistory = Planner.removeMonthlyCafeEntry(state.cafeHistory, chCtx.info.monthKey);
        saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
        renderPlan();
        showToast('Отметка о кафе снята');
      }
    });

    document.getElementById('plan-meals-container').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'cafe-dishes-input') {
        e.preventDefault();
        var saveBtn = document.querySelector('[data-cafe-save]');
        if (saveBtn) saveBtn.click();
      } else if (e.key === 'Enter' && e.target && e.target.id === 'offplan-title-input') {
        e.preventDefault();
        var opSave = document.querySelector('[data-offplan-save]');
        if (opSave) opSave.click();
      }
    });

    document.getElementById('recipe-search').addEventListener('input', function (e) {
      state.searchQuery = e.target.value;
      renderRecipes();
    });

    document.getElementById('category-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cat]');
      if (!btn) return;
      state.selectedCat = btn.getAttribute('data-cat');
      document.querySelectorAll('#category-filters .pill').forEach(function (p) {
        p.classList.toggle('pill--active', p === btn);
      });
      renderRecipes();
    });

    document.getElementById('tag-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tag]');
      if (!btn) return;
      var tag = btn.getAttribute('data-tag');
      state.selectedTag = state.selectedTag === tag ? '' : tag;
      document.querySelectorAll('#tag-filters .pill').forEach(function (p) {
        p.classList.toggle('pill--active', p.getAttribute('data-tag') === state.selectedTag);
      });
      renderRecipes();
    });

    document.getElementById('recipes-grid').addEventListener('click', function (e) {
      var favBtn = e.target.closest('[data-fav-id]');
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(favBtn.getAttribute('data-fav-id'));
        return;
      }
      var card = e.target.closest('[data-open-recipe]');
      if (card) {
        openRecipeModal(card.getAttribute('data-open-recipe'), null);
      }
    });

    document.getElementById('btn-add-recipe').addEventListener('click', function () {
      openModal('modal-add-recipe');
    });

    document.getElementById('form-add-recipe').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = document.getElementById('custom-title').value.trim();
      var category = document.getElementById('custom-category').value;
      var timeMin = Number(document.getElementById('custom-time').value) || 15;
      var calories = Number(document.getElementById('custom-kcal').value) || 250;
      var protein = Number(document.getElementById('custom-prot').value) || 15;
      var fat = Number(document.getElementById('custom-fat').value) || 8;
      var carbs = Number(document.getElementById('custom-carbs').value) || 20;
      var rawIngs = document.getElementById('custom-ingredients').value.split('\n');
      var rawSteps = document.getElementById('custom-steps').value.split('\n');

      var ingredients = rawIngs
        .map(function (line) { return line.trim(); })
        .filter(Boolean)
        .map(function (line) {
          var parts = line.split(/[-—:]/);
          var name = parts[0].trim();
          var amount = 0;
          var unit = 'по вкусу';
          if (parts[1]) {
            var m = parts[1].trim().match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
            if (m) {
              amount = Number(m[1].replace(',', '.'));
              unit = m[2].trim() || 'г';
            }
          }
          return { name: name, amount: amount, unit: unit, aisle: 'custom' };
        });

      var steps = rawSteps.map(function (s) { return s.trim(); }).filter(Boolean);
      var tags = [];
      if (timeMin <= 15) tags.push('quick');
      if (protein >= 18) tags.push('high-protein');
      var isVeg = document.getElementById('custom-veg').checked;
      if (isVeg) tags.push('vegetarian');
      if (document.getElementById('custom-df').checked) tags.push('dairy-free');

      var catMeta = PPApp.CATEGORIES[category] || { emoji: '🍽️' };
      var customRecipe = {
        id: 'custom_' + Date.now(),
        title: title,
        category: category,
        emoji: catMeta.emoji,
        gradient: ['#D1FAE5', '#059669'],
        timeMin: timeMin,
        servings: 1,
        calories: calories,
        protein: protein,
        fat: fat,
        carbs: carbs,
        fiber: 4,
        proteinType: isVeg ? 'plant' : 'dairy_egg',
        hasVeggies: true,
        hasComplexCarbs: carbs >= 25,
        hasHealthyFats: fat >= 8,
        description: 'Ваш собственный сбалансированный рецепт.',
        tags: tags,
        ingredients: ingredients,
        steps: steps
      };

      state.customRecipes.unshift(customRecipe);
      saveJson(STORAGE_KEYS.customRecipes, state.customRecipes);
      e.target.reset();
      closeModal('modal-add-recipe');
      renderRecipes();
      showToast('Рецепт добавлен в сборник!');
    });

    document.getElementById('modal-recipe-body').addEventListener('click', function (e) {
      var openSwapBtn = e.target.closest('[data-open-ing-swap]');
      if (openSwapBtn) {
        var openIdx = Number(openSwapBtn.getAttribute('data-open-ing-swap'));
        state.activeSwapIngIdx = state.activeSwapIngIdx === openIdx ? null : openIdx;
        renderRecipeModalBody();
        return;
      }
      if (e.target.closest('[data-close-ing-swap]')) {
        state.activeSwapIngIdx = null;
        renderRecipeModalBody();
        return;
      }
      var pickSubBtn = e.target.closest('[data-pick-ing-sub]');
      if (pickSubBtn && RecipeGenerator && RecipeGenerator.substituteIngredientInRecipe) {
        var subIdx = Number(pickSubBtn.getAttribute('data-swap-idx'));
        var subKey = pickSubBtn.getAttribute('data-pick-ing-sub');
        var curRec = state.activeRecipeDraft || getRecipeMap()[state.activeRecipeId];
        var oldIngName = curRec && curRec.ingredients && curRec.ingredients[subIdx] ? curRec.ingredients[subIdx].name : '';
        var adapted = RecipeGenerator.substituteIngredientInRecipe(curRec, subIdx, subKey);
        var newIngName = adapted && adapted.ingredients && adapted.ingredients[subIdx] ? adapted.ingredients[subIdx].name : '';
        state.activeRecipeDraft = adapted;
        state.activeSwapIngIdx = null;
        renderRecipeModalBody();
        showToast('Заменено: ' + oldIngName + ' → ' + newIngName);
        return;
      }
      var applyCustomBtn = e.target.closest('[data-apply-custom-sub]');
      if (applyCustomBtn && RecipeGenerator && RecipeGenerator.substituteIngredientInRecipe) {
        var customIdx = Number(applyCustomBtn.getAttribute('data-apply-custom-sub'));
        var customInp = document.getElementById('custom-ing-swap-input');
        var customVal = customInp ? customInp.value.trim() : '';
        if (!customVal) {
          showToast('Введите название продукта для замены');
          return;
        }
        var curRecC = state.activeRecipeDraft || getRecipeMap()[state.activeRecipeId];
        var oldIngC = curRecC && curRecC.ingredients && curRecC.ingredients[customIdx] ? curRecC.ingredients[customIdx].name : '';
        var adaptedC = RecipeGenerator.substituteIngredientInRecipe(curRecC, customIdx, customVal);
        var newIngC = adaptedC && adaptedC.ingredients && adaptedC.ingredients[customIdx] ? adaptedC.ingredients[customIdx].name : customVal;
        state.activeRecipeDraft = adaptedC;
        state.activeSwapIngIdx = null;
        renderRecipeModalBody();
        showToast('Заменено: ' + oldIngC + ' → ' + newIngC);
        return;
      }
      if (e.target.id === 'btn-adapt-reset') {
        state.activeRecipeDraft = null;
        state.activeSwapIngIdx = null;
        renderRecipeModalBody();
        showToast('Возвращен исходный рецепт');
        return;
      }
      if (e.target.id === 'btn-adapt-save-only') {
        var savedOnly = saveAdaptedRecipeDraft();
        if (!savedOnly) return;
        state.activeRecipeId = savedOnly.id;
        state.activeRecipeDraft = null;
        state.activeSwapIngIdx = null;
        renderRecipeModalBody();
        showToast('Адаптированный рецепт сохранен в сборник! 💾');
        return;
      }
      if (e.target.id === 'btn-adapt-apply-plan') {
        var savedPlanRec = saveAdaptedRecipeDraft();
        if (!savedPlanRec) return;
        var targetSlot = state.activeRecipeSlot || 'lunch';
        var startD = (state.activeRecipeBatch && state.activeRecipeBatch.isBatch)
          ? state.activeRecipeBatch.startDay
          : state.activeRecipeDayIdx;
        var endD = (state.activeRecipeBatch && state.activeRecipeBatch.isBatch)
          ? state.activeRecipeBatch.endDay
          : state.activeRecipeDayIdx;
        for (var ad = startD; ad <= endD; ad++) {
          state.plan = Planner.setMeal(state.plan, ad, targetSlot, savedPlanRec.id);
          if (targetSlot === 'lunch_dinner') {
            delete state.eatenMeals[ad + ':lunch'];
            delete state.eatenMeals[ad + ':dinner'];
          } else {
            delete state.eatenMeals[ad + ':' + targetSlot];
          }
        }
        saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
        saveJson(STORAGE_KEYS.plan, state.plan);
        state.activeRecipeId = savedPlanRec.id;
        state.activeRecipeDraft = null;
        state.activeSwapIngIdx = null;
        renderPlan();
        if (state.tab === 'shopping') renderShopping();
        renderRecipeModalBody();
        showToast('Рецепт обновлен в плане и списке покупок! ✅');
        return;
      }

      var presetBtn = e.target.closest('[data-preset-servings]');
      if (presetBtn) {
        state.activeServings = Number(presetBtn.getAttribute('data-preset-servings')) || 1;
        renderRecipeModalBody();
        return;
      }
      if (e.target.id === 'btn-wake-lock') {
        toggleWakeLock();
      } else if (e.target.id === 'btn-cook-timer') {
        var rObj = state.activeRecipeDraft || getRecipeMap()[state.activeRecipeId];
        var dMin = Number(e.target.getAttribute('data-default-min')) || (rObj && rObj.timeMin) || 10;
        startOrToggleRecipeTimer(dMin, rObj ? rObj.title : 'Готовка');
      } else if (e.target.id === 'btn-cook-timer-reset') {
        stopCookTimer();
        showToast('Таймер остановлен');
      } else if (e.target.id === 'btn-servings-minus' && state.activeServings > 0.5) {
        state.activeServings = Math.max(0.5, Math.round((state.activeServings - 0.5) * 20) / 20);
        renderRecipeModalBody();
      } else if (e.target.id === 'btn-servings-plus' && state.activeServings < 24) {
        state.activeServings = Math.round((state.activeServings + 0.5) * 20) / 20;
        renderRecipeModalBody();
      } else if (e.target.id === 'btn-modal-fav') {
        toggleFavorite(state.activeRecipeId);
      } else if (e.target.id === 'btn-modal-dislike') {
        toggleDislikedRecipe(state.activeRecipeId);
      } else if (e.target.id === 'btn-assign-meal') {
        var dayIdx = Number(document.getElementById('assign-day-select').value);
        var slot = document.getElementById('assign-slot-select').value;
        var assignRecipeId = state.activeRecipeId;
        if (state.activeRecipeDraft) {
          var savedAssign = saveAdaptedRecipeDraft();
          if (savedAssign) {
            assignRecipeId = savedAssign.id;
            state.activeRecipeId = savedAssign.id;
            state.activeRecipeDraft = null;
          }
        }
        state.plan = Planner.setMeal(state.plan, dayIdx, slot, assignRecipeId);
        if (slot === 'lunch_dinner') {
          delete state.eatenMeals[dayIdx + ':lunch'];
          delete state.eatenMeals[dayIdx + ':dinner'];
        } else {
          delete state.eatenMeals[dayIdx + ':' + slot];
        }
        saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
        saveJson(STORAGE_KEYS.plan, state.plan);
        state.selectedDayIdx = dayIdx;
        renderPlan();
        closeModal('modal-recipe');
        showToast('Блюдо добавлено в ' + PPApp.DAYS[dayIdx].label.toLowerCase());
      }
    });

    document.getElementById('modal-recipe-body').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target && e.target.id === 'custom-ing-swap-input') {
        e.preventDefault();
        var applyBtn = document.querySelector('#modal-recipe-body [data-apply-custom-sub]');
        if (applyBtn) applyBtn.click();
      }
    });

    document.getElementById('shopping-groups').addEventListener('click', function (e) {
      var boxToggle = e.target.closest('[data-toggle-staples-box]');
      if (boxToggle) {
        state.homeStaplesExpanded = !state.homeStaplesExpanded;
        renderShopping();
        return;
      }
      var stapleBtn = e.target.closest('[data-toggle-staple]');
      if (stapleBtn) {
        e.stopPropagation();
        toggleHomeStaple(stapleBtn.getAttribute('data-toggle-staple'));
        return;
      }
      var delBtn = e.target.closest('[data-del-manual]');
      if (delBtn) {
        e.stopPropagation();
        var delId = delBtn.getAttribute('data-del-manual');
        state.shoppingManual = state.shoppingManual.filter(function (m) { return m.id !== delId; });
        saveJson(STORAGE_KEYS.shoppingManual, state.shoppingManual);
        renderShopping();
        return;
      }
      var row = e.target.closest('[data-toggle-shop]');
      if (!row) return;
      var itemId = row.getAttribute('data-toggle-shop');
      if (state.shoppingChecked[itemId]) {
        delete state.shoppingChecked[itemId];
      } else {
        state.shoppingChecked[itemId] = true;
      }
      saveJson(STORAGE_KEYS.shoppingChecked, state.shoppingChecked);
      renderShopping();
    });

    document.getElementById('manual-item-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = document.getElementById('manual-item-input');
      var name = input.value.trim();
      if (!name) return;
      state.shoppingManual.push({ id: String(Date.now()), name: name, amountText: '1 шт' });
      saveJson(STORAGE_KEYS.shoppingManual, state.shoppingManual);
      input.value = '';
      renderShopping();
    });

    document.getElementById('btn-reset-shopping').addEventListener('click', function () {
      state.shoppingChecked = {};
      saveJson(STORAGE_KEYS.shoppingChecked, state.shoppingChecked);
      renderShopping();
      showToast('Отметки сброшены');
    });

    document.getElementById('btn-copy-shopping').addEventListener('click', function () {
      var scope = getShoppingScope();
      var split = splitShoppingGroupsByStaples(getCurrentShoppingGroups());
      var text = Planner.formatShoppingListAsText(
        split.activeGroups,
        state.shoppingChecked,
        state.prefs.people,
        state.prefs,
        scope.textScope
      );
      if (!text) {
        showToast('Все продукты уже куплены!');
        return;
      }
      copyToClipboard(text, 'Список покупок скопирован!');
    });

    document.getElementById('btn-share-shopping').addEventListener('click', function () {
      var scope = getShoppingScope();
      var split = splitShoppingGroupsByStaples(getCurrentShoppingGroups());
      var text = Planner.formatShoppingListAsText(
        split.activeGroups,
        state.shoppingChecked,
        state.prefs.people,
        state.prefs,
        scope.textScope
      );
      if (!text) {
        showToast('Все продукты уже куплены!');
        return;
      }
      shareOrCopy('Список покупок ' + scope.textScope, text, 'Список покупок скопирован!');
    });

    document.querySelectorAll('[data-shop-days]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextDays = Number(btn.getAttribute('data-shop-days')) || 7;
        if (nextDays === state.shopDays) return;
        state.shopDays = nextDays;
        renderPlanShopping();
        renderShopping();
      });
    });

    document.getElementById('swap-day-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-swap-with-day]');
      if (!btn) return;
      var targetIdx = Number(btn.getAttribute('data-swap-with-day'));
      var srcIdx = state.swapSourceDayIdx;
      state.plan = Planner.swapDays(state.plan, srcIdx, targetIdx);
      state.lockedMeals = swapDayKeyedMap(state.lockedMeals, srcIdx, targetIdx);
      state.eatenMeals = swapDayKeyedMap(state.eatenMeals, srcIdx, targetIdx);
      if (state.cafeDayOverride === srcIdx) state.cafeDayOverride = targetIdx;
      else if (state.cafeDayOverride === targetIdx) state.cafeDayOverride = srcIdx;
      var swCafeCur = Planner.getMonthlyCafeRecommendation(state.cafeHistory, new Date()).currentEntry;
      if (swCafeCur && (swCafeCur.dayIdx === srcIdx || swCafeCur.dayIdx === targetIdx)) {
        var nextCafeDay = swCafeCur.dayIdx === srcIdx ? targetIdx : srcIdx;
        state.cafeHistory = Planner.upsertMonthlyCafeEntry(state.cafeHistory, Object.assign({}, swCafeCur, { dayIdx: nextCafeDay }));
        saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
      }
      var swWeekStart = Planner.getCurrentWeekStartYmd(new Date());
      if (state.mealHistory && Array.isArray(state.mealHistory.offPlanLogs)) {
        var movedOffPlan = false;
        var swappedLogs = state.mealHistory.offPlanLogs.map(function (item) {
          if (!item || (item.date && item.date < swWeekStart)) return item;
          if (item.dayIdx === srcIdx) {
            movedOffPlan = true;
            return Object.assign({}, item, { dayIdx: targetIdx });
          }
          if (item.dayIdx === targetIdx) {
            movedOffPlan = true;
            return Object.assign({}, item, { dayIdx: srcIdx });
          }
          return item;
        });
        if (movedOffPlan) {
          state.mealHistory = Planner.normalizeMealHistory({ recentWeeks: state.mealHistory.recentWeeks, offPlanLogs: swappedLogs });
          saveJson(STORAGE_KEYS.mealHistory, state.mealHistory);
        }
      }
      saveJson(STORAGE_KEYS.lockedMeals, state.lockedMeals);
      saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
      saveJson(STORAGE_KEYS.plan, state.plan);
      state.selectedDayIdx = targetIdx;
      closeModal('modal-swap-day');
      renderPlan();
      showToast('Меню дней поменялось местами ⇄');
    });

    ['settings', 'modal'].forEach(function (prefix) {
      var addBtn = document.getElementById('btn-' + prefix + '-add-excl');
      var inp = document.getElementById(prefix + '-excluded-input');
      var chipsEl = document.getElementById(prefix + '-excluded-chips');
      var presetsEl = document.getElementById(prefix + '-excluded-presets');
      if (addBtn && inp) {
        addBtn.addEventListener('click', function () {
          addExcludedTerms(inp.value);
          inp.value = '';
        });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            addExcludedTerms(inp.value);
            inp.value = '';
          }
        });
      }
      if (chipsEl) {
        chipsEl.addEventListener('click', function (e) {
          var chip = e.target.closest('[data-remove-excl]');
          if (!chip) return;
          toggleExcludedTerm(chip.getAttribute('data-remove-excl'));
        });
      }
      if (presetsEl) {
        presetsEl.addEventListener('click', function (e) {
          var btn = e.target.closest('[data-toggle-excl]');
          if (!btn) return;
          toggleExcludedTerm(btn.getAttribute('data-toggle-excl'));
        });
      }
    });

    document.getElementById('setting-goal').addEventListener('change', function (e) {
      renderPeopleSummaryList('settings-people-summary', e.target.value);
    });

    document.getElementById('btn-apply-settings').addEventListener('click', function () {
      var prefs = Object.assign({}, state.prefs, {
        balanceGoal: document.getElementById('setting-goal').value,
        prepDays: Number(document.getElementById('setting-prep-days').value),
        season: document.getElementById('setting-season').value,
        sameLunchDinner: document.getElementById('setting-same-lunch-dinner').checked,
        prepAllMeals: document.getElementById('setting-prep-all').checked,
        includeDinnerSalad: document.getElementById('setting-include-salad').checked,
        includeFruits: document.getElementById('setting-include-fruits').checked,
        vegetarian: document.getElementById('setting-vegetarian').checked,
        dairyFree: document.getElementById('setting-dairy-free').checked,
        quickOnly: document.getElementById('setting-quick').checked
      });
      regeneratePlan(prefs);
      switchTab('plan');
    });

    document.getElementById('btn-reset-all').addEventListener('click', function () {
      if (!window.confirm('Сбросить все настройки, историю кафе, замеры веса, свои рецепты и план?')) return;
      Object.keys(STORAGE_KEYS).forEach(function (k) {
        localStorage.removeItem(STORAGE_KEYS[k]);
      });
      state.prefs = Planner.normalizePrefs(null);
      state.customRecipes = [];
      state.favorites = {};
      state.shoppingChecked = {};
      state.shoppingManual = [];
      state.lockedMeals = {};
      state.eatenMeals = {};
      state.waterLog = {};
      state.cafeHistory = [];
      state.mealHistory = Planner.normalizeMealHistory(null);
      state.weightLog = {};
      state.homeStaples = Object.assign({}, DEFAULT_HOME_STAPLES);
      state.theme = 'auto';
      state.shopDays = 7;
      state.selectedDayIdx = getTodayDayIdx();
      stopCookTimer();
      releaseWakeLock(false);
      applyTheme();
      state.plan = Planner.generateWeeklyPlan(getAllRecipes(), state.prefs);
      saveJson(STORAGE_KEYS.plan, state.plan);
      renderSettings();
      renderPlan();
      showToast('Все данные сброшены');
    });

    document.getElementById('btn-open-phone').addEventListener('click', function () {
      updatePhoneUrlDisplays();
      openModal('modal-phone');
    });

    // Fridge Ingredient-to-Recipe Generator bindings
    document.getElementById('btn-open-fridge-plan').addEventListener('click', openFridgeModal);
    document.getElementById('btn-open-fridge-recipes').addEventListener('click', openFridgeModal);

    document.getElementById('fridge-add-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = document.getElementById('fridge-input');
      if (inp.value.trim()) {
        addFridgeIngredients(inp.value);
        inp.value = '';
      }
    });

    document.getElementById('btn-fridge-clear').addEventListener('click', function () {
      state.fridge.ingredients = [];
      state.fridge.options = [];
      state.fridge.selectedOptionIdx = 0;
      renderFridgeChips();
      renderFridgeResult();
    });

    document.getElementById('fridge-selected-chips').addEventListener('click', function (e) {
      var del = e.target.closest('[data-remove-fridge]');
      if (!del) return;
      var idx = Number(del.getAttribute('data-remove-fridge'));
      state.fridge.ingredients.splice(idx, 1);
      renderFridgeChips();
    });

    document.getElementById('fridge-quick-chips').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-quick-ing]');
      if (!chip) return;
      var name = chip.getAttribute('data-quick-ing');
      var norm = name.toLowerCase();
      var idx = state.fridge.ingredients.findIndex(function (x) { return x.toLowerCase() === norm; });
      if (idx !== -1) {
        state.fridge.ingredients.splice(idx, 1);
      } else {
        state.fridge.ingredients.push(name);
      }
      state.fridge.variant = 0;
      renderFridgeChips();
    });

    document.getElementById('btn-run-fridge-gen').addEventListener('click', function () {
      var inp = document.getElementById('fridge-input');
      if (inp && inp.value.trim()) {
        addFridgeIngredients(inp.value);
        inp.value = '';
      }
      runFridgeGeneration(0);
    });

    document.getElementById('fridge-result').addEventListener('click', function (e) {
      var optBtn = e.target.closest('[data-select-gen-opt]');
      if (optBtn) {
        state.fridge.selectedOptionIdx = Number(optBtn.getAttribute('data-select-gen-opt')) || 0;
        renderFridgeResult();
        return;
      }
      if (e.target.id === 'btn-fridge-alt') {
        runFridgeGeneration((state.fridge.variant || 0) + 1);
      } else if (e.target.id === 'btn-fridge-save') {
        saveGeneratedRecipeIfNeeded();
        renderFridgeResult();
        showToast('Рецепт сохранен в ваш сборник!');
      } else if (e.target.id === 'btn-fridge-assign') {
        var saved = saveGeneratedRecipeIfNeeded();
        if (!saved) return;
        var dayIdx = Number(document.getElementById('fridge-assign-day').value);
        var slot = document.getElementById('fridge-assign-slot').value;
        state.plan = Planner.setMeal(state.plan, dayIdx, slot, saved.id);
        if (slot === 'lunch_dinner') {
          delete state.eatenMeals[dayIdx + ':lunch'];
          delete state.eatenMeals[dayIdx + ':dinner'];
        } else {
          delete state.eatenMeals[dayIdx + ':' + slot];
        }
        saveJson(STORAGE_KEYS.eatenMeals, state.eatenMeals);
        saveJson(STORAGE_KEYS.plan, state.plan);
        state.selectedDayIdx = dayIdx;
        renderPlan();
        closeModal('modal-fridge-gen');
        showToast('Рецепт добавлен в ' + PPApp.DAYS[dayIdx].label.toLowerCase() + '!');
      } else {
        var existingCard = e.target.closest('[data-open-existing]');
        if (existingCard) {
          closeModal('modal-fridge-gen');
          openRecipeModal(existingCard.getAttribute('data-open-existing'), null);
        }
      }
    });

    // Inline Plan Shopping bindings
    document.getElementById('btn-plan-shop-toggle').addEventListener('click', function () {
      state.planShopExpanded = !state.planShopExpanded;
      renderPlanShopping();
    });

    document.getElementById('btn-plan-shop-copy').addEventListener('click', function () {
      var scope = getShoppingScope();
      var split = splitShoppingGroupsByStaples(getCurrentShoppingGroups());
      var text = Planner.formatShoppingListAsText(
        split.activeGroups,
        state.shoppingChecked,
        state.prefs.people,
        state.prefs,
        scope.textScope
      );
      if (!text) {
        showToast('Все продукты уже куплены!');
        return;
      }
      copyToClipboard(text, 'Список покупок скопирован!');
    });

    document.getElementById('btn-plan-shop-share').addEventListener('click', function () {
      var scope = getShoppingScope();
      var split = splitShoppingGroupsByStaples(getCurrentShoppingGroups());
      var text = Planner.formatShoppingListAsText(
        split.activeGroups,
        state.shoppingChecked,
        state.prefs.people,
        state.prefs,
        scope.textScope
      );
      if (!text) {
        showToast('Все продукты уже куплены!');
        return;
      }
      shareOrCopy('Список покупок ' + scope.textScope, text, 'Список покупок скопирован!');
    });

    document.getElementById('plan-shopping-body').addEventListener('click', function (e) {
      var boxToggle = e.target.closest('[data-toggle-staples-box]');
      if (boxToggle) {
        state.homeStaplesExpanded = !state.homeStaplesExpanded;
        renderPlanShopping();
        return;
      }
      var stapleBtn = e.target.closest('[data-toggle-staple]');
      if (stapleBtn) {
        e.stopPropagation();
        toggleHomeStaple(stapleBtn.getAttribute('data-toggle-staple'));
        return;
      }
      var row = e.target.closest('[data-toggle-shop]');
      if (!row) return;
      var itemId = row.getAttribute('data-toggle-shop');
      if (state.shoppingChecked[itemId]) {
        delete state.shoppingChecked[itemId];
      } else {
        state.shoppingChecked[itemId] = true;
      }
      saveJson(STORAGE_KEYS.shoppingChecked, state.shoppingChecked);
      renderPlanShopping();
      updateShoppingBadge();
    });

    document.getElementById('btn-phone-modal-from-settings').addEventListener('click', function () {
      updatePhoneUrlDisplays();
      openModal('modal-phone');
    });

    document.getElementById('btn-copy-phone-url').addEventListener('click', function () {
      copyToClipboard(document.getElementById('settings-phone-url').textContent, 'Ссылка скопирована!');
    });

    document.getElementById('btn-modal-copy-url').addEventListener('click', function () {
      copyToClipboard(document.getElementById('modal-phone-url').textContent, 'Ссылка скопирована!');
    });

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    // v15: Theme, Partner Sync, Timer Bar, Budget Prices, Backup Export/Import
    document.getElementById('btn-theme-toggle').addEventListener('click', function () {
      var next = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
      setThemeMode(next);
    });

    document.getElementById('setting-theme').addEventListener('change', function (e) {
      setThemeMode(e.target.value);
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) {
        mq.addEventListener('change', function () {
          if (state.theme === 'auto') applyTheme();
        });
      }
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && state.wakeLockWanted) {
        var modalEl = document.getElementById('modal-recipe');
        if (modalEl && !modalEl.hidden) {
          requestWakeLockSilent();
        }
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      document.querySelectorAll('.modal-backdrop').forEach(function (m) {
        if (!m.hidden) closeModal(m.id);
      });
    });

    document.getElementById('btn-sync-partner').addEventListener('click', function () {
      var code = Planner.encodeSyncPayload(state.plan, state.prefs, state.lockedMeals, state.cafeHistory);
      if (!code) return;
      var syncUrl = getShareBaseUrl() + '#sync=' + code;
      var shareText = 'Наше сбалансированное меню и список покупок на неделю:\n' + syncUrl;
      shareOrCopy('Общее меню на двоих — Баланс Меню', shareText, 'Ссылка на общее меню скопирована! Отправьте партнёру.');
    });

    var dislikedChipsEl = document.getElementById('settings-disliked-chips');
    if (dislikedChipsEl) {
      dislikedChipsEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-remove-disliked]');
        if (!btn) return;
        toggleDislikedRecipe(btn.getAttribute('data-remove-disliked'));
      });
    }

    var wtBodyEl = document.getElementById('weight-tracker-body');
    if (wtBodyEl) {
      wtBodyEl.addEventListener('click', function (e) {
        var saveBtn = e.target.closest('[data-wt-save]');
        if (saveBtn) {
          var perId = saveBtn.getAttribute('data-wt-save');
          var card = saveBtn.closest('[data-wt-person]');
          var wEl = card ? card.querySelector('[data-wt-weight]') : null;
          var waistEl = card ? card.querySelector('[data-wt-waist]') : null;
          var wVal = wEl ? Math.round(Number(wEl.value) * 10) / 10 : NaN;
          var waistRaw = waistEl && waistEl.value !== '' ? Math.round(Number(waistEl.value) * 10) / 10 : 0;
          if (isNaN(wVal) || wVal < 35 || wVal > 200) {
            showToast('Укажите вес от 35 до 200 кг');
            return;
          }
          if (waistRaw && (waistRaw < 45 || waistRaw > 170)) {
            showToast('Укажите талию от 45 до 170 см');
            return;
          }
          var now = new Date();
          var mm = now.getMonth() + 1;
          var dd = now.getDate();
          var today = now.getFullYear() + '-' + (mm < 10 ? '0' + mm : mm) + '-' + (dd < 10 ? '0' + dd : dd);
          var list = Array.isArray(state.weightLog[perId]) ? state.weightLog[perId].slice() : [];
          list = list.filter(function (item) { return item && item.date !== today; });
          list.unshift({ date: today, weightKg: wVal, waistCm: waistRaw || 0 });
          state.weightLog[perId] = list.slice(0, 24);
          saveJson(STORAGE_KEYS.weightLog, state.weightLog);

          var updatedNorm = null;
          var nextPeople = (state.prefs.people || []).map(function (p) {
            if (p.id !== perId) return p;
            var np = Object.assign({}, p, { weightKg: wVal });
            updatedNorm = Planner.calculatePersonNorm(np, state.prefs.balanceGoal);
            return np;
          });
          state.prefs = Planner.normalizePrefs(Object.assign({}, state.prefs, { people: nextPeople }));
          saveJson(STORAGE_KEYS.prefs, state.prefs);
          renderSettings();
          renderPlan();
          if (state.tab === 'shopping') renderShopping();
          showToast(updatedNorm ? ('Вес сохранен! Новая норма: ' + updatedNorm.targetCalories + ' ккал') : 'Вес сохранен!');
          return;
        }
        var delBtn = e.target.closest('[data-wt-del]');
        if (delBtn) {
          var parts = String(delBtn.getAttribute('data-wt-del') || '').split(':');
          var dPerId = parts[0];
          var dIdx = Number(parts[1]);
          if (Array.isArray(state.weightLog[dPerId]) && !isNaN(dIdx)) {
            state.weightLog[dPerId].splice(dIdx, 1);
            saveJson(STORAGE_KEYS.weightLog, state.weightLog);
            renderWeightTracker();
            showToast('Запись удалена');
          }
        }
      });
    }

    var forceUpdateBtn = document.getElementById('btn-force-update');
    if (forceUpdateBtn) {
      forceUpdateBtn.addEventListener('click', function () {
        if (location.protocol === 'file:') {
          showToast('Вы открыли офлайн-файл — чтобы обновить, откройте онлайн-ссылку или скачайте свежий pp-menu-standalone.html');
          return;
        }
        showToast('Очищаем кэш и загружаем свежую версию...');
        var tasks = [];
        if (typeof caches !== 'undefined' && caches.keys) {
          tasks.push(caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) { return caches.delete(k); }));
          }));
        }
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
          tasks.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
            return Promise.all(regs.map(function (r) { return r.unregister(); }));
          }));
        }
        Promise.all(tasks).catch(function () {}).then(function () {
          var targetUrl = location.pathname + '?v=' + APP_VERSION + '&r=' + Date.now() + (location.hash || '');
          location.replace(targetUrl);
        });
      });
    }

    document.getElementById('btn-bar-timer-toggle').addEventListener('click', pauseOrResumeCookTimer);
    document.getElementById('btn-bar-timer-stop').addEventListener('click', function () {
      stopCookTimer();
      showToast('Таймер остановлен');
    });

    document.getElementById('btn-export-backup').addEventListener('click', function () {
      var backup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        prefs: state.prefs,
        plan: state.plan,
        customRecipes: state.customRecipes,
        favorites: state.favorites,
        lockedMeals: state.lockedMeals,
        homeStaples: state.homeStaples,
        shoppingManual: state.shoppingManual,
        cafeHistory: state.cafeHistory,
        mealHistory: state.mealHistory,
        weightLog: state.weightLog,
        theme: state.theme
      };
      var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'balans-menu-backup-' + Planner.formatDateYmd(new Date()) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('Резервная копия скачана 💾');
    });

    document.getElementById('btn-import-backup').addEventListener('click', function () {
      document.getElementById('input-import-backup').click();
    });

    document.getElementById('input-import-backup').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(String(reader.result || ''));
          if (!data || (!data.prefs && !data.plan)) {
            showToast('Неверный формат файла копии');
            return;
          }
          if (data.prefs) {
            state.prefs = Planner.normalizePrefs(data.prefs);
            saveJson(STORAGE_KEYS.prefs, state.prefs);
          }
          if (data.plan && Array.isArray(data.plan.days) && data.plan.days.length === 7) {
            state.plan = data.plan;
            saveJson(STORAGE_KEYS.plan, state.plan);
          }
          if (Array.isArray(data.customRecipes)) {
            state.customRecipes = data.customRecipes;
            saveJson(STORAGE_KEYS.customRecipes, state.customRecipes);
          }
          if (data.favorites && typeof data.favorites === 'object') {
            state.favorites = data.favorites;
            saveJson(STORAGE_KEYS.favorites, state.favorites);
          }
          if (data.lockedMeals && typeof data.lockedMeals === 'object') {
            state.lockedMeals = data.lockedMeals;
            saveJson(STORAGE_KEYS.lockedMeals, state.lockedMeals);
          }
          if (data.homeStaples && typeof data.homeStaples === 'object') {
            state.homeStaples = data.homeStaples;
            saveJson(STORAGE_KEYS.homeStaples, state.homeStaples);
          }
          if (Array.isArray(data.shoppingManual)) {
            state.shoppingManual = data.shoppingManual;
            saveJson(STORAGE_KEYS.shoppingManual, state.shoppingManual);
          }
          if (Array.isArray(data.cafeHistory)) {
            state.cafeHistory = Planner.normalizeCafeHistory(data.cafeHistory);
            saveJson(STORAGE_KEYS.cafeHistory, state.cafeHistory);
          }
          if (data.mealHistory && typeof data.mealHistory === 'object') {
            state.mealHistory = Planner.normalizeMealHistory(data.mealHistory);
            saveJson(STORAGE_KEYS.mealHistory, state.mealHistory);
          }
          if (data.weightLog && typeof data.weightLog === 'object') {
            state.weightLog = data.weightLog;
            saveJson(STORAGE_KEYS.weightLog, state.weightLog);
          }
          if (data.theme) {
            setThemeMode(data.theme);
          }
          renderPlan();
          renderRecipes();
          renderSettings();
          showToast('Данные восстановлены из копии! 📂');
        } catch (err) {
          showToast('Не удалось прочитать файл копии');
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });
  }

  // ==================== INIT ====================
  function init() {
    applyTheme();
    ensurePlan();
    bindEvents();
    tryImportFromUrlHash();
    window.addEventListener('hashchange', tryImportFromUrlHash);
    renderPlan();
    renderRecipes();
    detectPhoneNetworkUrl();
    setupPwaInstall();

    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        // Ignore registration errors in restricted contexts
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
