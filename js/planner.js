(function (global) {
  'use strict';

  var PPApp = (global.PPApp = global.PPApp || {});

  var ACTIVITY_LEVELS = {
    sedentary: { id: 'sedentary', label: 'Сидячий образ жизни', factor: 1.2 },
    light: { id: 'light', label: 'Легкая активность (1–3 трен.)', factor: 1.375 },
    moderate: { id: 'moderate', label: 'Умеренная (3–5 трен.)', factor: 1.55 },
    active: { id: 'active', label: 'Высокая (спорт каждый день)', factor: 1.725 }
  };

  var DEFAULT_PEOPLE = [
    { id: 'p_man', name: 'Мужчина', gender: 'male', heightCm: 184, weightKg: 76, age: 30, activity: 'light' },
    { id: 'p_woman', name: 'Женщина', gender: 'female', heightCm: 165, weightKg: 55, age: 30, activity: 'light' }
  ];

  var DEFAULT_PREFS = {
    balanceGoal: 'balance',
    targetCalories: 1750,
    people: DEFAULT_PEOPLE,
    peopleCount: 2,
    activePersonIdx: 0,
    prepDays: 1,
    prepAllMeals: false,
    sameLunchDinner: true,
    vegetarian: false,
    dairyFree: false,
    quickOnly: false,
    includeDinnerSalad: true,
    includeFruits: true,
    season: 'auto',
    excludedIngredients: [],
    dislikedRecipes: []
  };

  var SEASONS = {
    winter: { id: 'winter', label: 'Зима', emoji: '❄️' },
    spring: { id: 'spring', label: 'Весна', emoji: '🌱' },
    summer: { id: 'summer', label: 'Лето', emoji: '☀️' },
    autumn: { id: 'autumn', label: 'Осень', emoji: '🍂' }
  };

  function getActiveSeason(seasonPref) {
    if (seasonPref && SEASONS[seasonPref]) return seasonPref;
    var month = new Date().getMonth(); // 0=Jan..11=Dec
    if (month === 11 || month === 0 || month === 1) return 'winter';
    if (month >= 2 && month <= 4) return 'spring';
    if (month >= 5 && month <= 7) return 'summer';
    return 'autumn';
  }

  function getGoalProfile(balanceGoal) {
    var goals = PPApp.BALANCE_GOALS || {
      balance: {
        id: 'balance',
        label: 'Баланс (ВОЗ 25/30/45)',
        short: 'Баланс',
        defaultCalories: 1650,
        proteinPct: 25,
        fatPct: 30,
        carbsPct: 45,
        fiberTarget: 25
      }
    };
    return goals[balanceGoal] || goals.balance;
  }

  function normalizePerson(p, idx) {
    var src = p || {};
    var gender = src.gender === 'female' ? 'female' : 'male';
    var heightCm = Math.max(120, Math.min(230, Math.round(Number(src.heightCm) || (gender === 'male' ? 184 : 165))));
    var weightKg = Math.max(35, Math.min(200, Math.round((Number(src.weightKg) || (gender === 'male' ? 76 : 55)) * 10) / 10));
    var age = Math.max(14, Math.min(95, Math.round(Number(src.age) || 30)));
    var activity = ACTIVITY_LEVELS[src.activity] ? src.activity : 'light';
    var defaultName = gender === 'male' ? 'Мужчина' : 'Женщина';
    var name = String(src.name || '').trim() || defaultName;
    return {
      id: src.id || ('person_' + (idx || 0)),
      name: name,
      gender: gender,
      heightCm: heightCm,
      weightKg: weightKg,
      age: age,
      activity: activity
    };
  }

  function normalizePrefs(prefs) {
    var merged = Object.assign({}, DEFAULT_PREFS, prefs || {});
    var goals = PPApp.BALANCE_GOALS || {};
    if (!goals[merged.balanceGoal]) {
      merged.balanceGoal = 'balance';
    }

    var rawPeople = Array.isArray(merged.people) && merged.people.length > 0
      ? merged.people
      : DEFAULT_PEOPLE;
    merged.people = rawPeople.slice(0, 6).map(function (person, i) {
      return normalizePerson(person, i);
    });
    merged.peopleCount = merged.people.length;

    var activeIdx = Math.round(Number(merged.activePersonIdx) || 0);
    if (activeIdx < 0 || activeIdx >= merged.people.length) activeIdx = 0;
    merged.activePersonIdx = activeIdx;

    var prep = Math.round(Number(merged.prepDays) || 1);
    if (prep < 1) prep = 1;
    if (prep > 3) prep = 3;
    merged.prepDays = prep;

    merged.prepAllMeals = !!merged.prepAllMeals;
    merged.sameLunchDinner = merged.sameLunchDinner !== false;
    merged.targetCalories = Number(merged.targetCalories) || getGoalProfile(merged.balanceGoal).defaultCalories;
    merged.vegetarian = !!merged.vegetarian;
    merged.dairyFree = !!merged.dairyFree;
    merged.quickOnly = !!merged.quickOnly;
    merged.includeDinnerSalad = merged.includeDinnerSalad !== false;
    merged.includeFruits = merged.includeFruits !== false;
    merged.season = SEASONS[merged.season] ? merged.season : 'auto';

    var rawExcl = Array.isArray(merged.excludedIngredients) ? merged.excludedIngredients : [];
    var exclSeen = {};
    merged.excludedIngredients = rawExcl
      .map(function (x) { return String(x || '').trim().toLowerCase(); })
      .filter(function (x) {
        if (!x || exclSeen[x]) return false;
        exclSeen[x] = true;
        return true;
      })
      .slice(0, 30);

    var rawDis = Array.isArray(merged.dislikedRecipes) ? merged.dislikedRecipes : [];
    var disSeen = {};
    merged.dislikedRecipes = rawDis
      .map(function (x) { return String(x || '').trim(); })
      .filter(function (x) {
        if (!x || disSeen[x]) return false;
        disSeen[x] = true;
        return true;
      })
      .slice(0, 60);

    return merged;
  }

  /**
   * Calculate daily kcal & macro targets using Mifflin-St Jeor equation.
   */
  function calculatePersonNorm(person, balanceGoal) {
    var p = normalizePerson(person, 0);
    var goal = getGoalProfile(balanceGoal);
    var act = ACTIVITY_LEVELS[p.activity] || ACTIVITY_LEVELS.light;

    var bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.gender === 'male' ? 5 : -161);
    var tdee = bmr * act.factor;

    var goalFactor = 1.0;
    if (goal.id === 'light') goalFactor = 0.85;
    if (goal.id === 'active') goalFactor = 1.08;

    var targetCalories = Math.round((Math.max(bmr, tdee * goalFactor)) / 10) * 10;
    var proteinG = Math.round((targetCalories * (goal.proteinPct / 100)) / 4);
    var fatG = Math.round((targetCalories * (goal.fatPct / 100)) / 9);
    var carbsG = Math.round((targetCalories * (goal.carbsPct / 100)) / 4);
    var fiberTarget = Math.max(22, Math.round((targetCalories / 1000) * 14));

    return {
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      targetCalories: targetCalories,
      proteinG: proteinG,
      fatG: fatG,
      carbsG: carbsG,
      fiberTarget: fiberTarget,
      proteinPct: goal.proteinPct,
      fatPct: goal.fatPct,
      carbsPct: goal.carbsPct
    };
  }

  function getPrepBlocks(prepDays) {
    if (prepDays === 2) {
      return [[0, 1], [2, 3], [4, 5], [6]];
    }
    if (prepDays === 3) {
      return [[0, 1, 2], [3, 4, 5], [6]];
    }
    return [[0], [1], [2], [3], [4], [5], [6]];
  }

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function normalizeExclNeedle(term) {
    var s = String(term || '').trim().toLowerCase();
    if (s.length >= 4 && /[аяыиуюеоьй]$/.test(s)) {
      return s.slice(0, -1);
    }
    return s;
  }

  function isRecipeExcluded(recipe, excludedList) {
    if (!excludedList || excludedList.length === 0) return false;
    var title = String((recipe && recipe.title) || '').toLowerCase();
    var ings = (recipe && Array.isArray(recipe.ingredients) ? recipe.ingredients : [])
      .map(function (i) { return String((i && i.name) || '').toLowerCase(); });
    for (var k = 0; k < excludedList.length; k++) {
      var rawTerm = String(excludedList[k] || '').trim().toLowerCase();
      var needle = normalizeExclNeedle(rawTerm);
      if (!needle) continue;
      if (needle === 'рыб' && recipe && recipe.proteinType === 'fish') return true;
      if (needle === 'творог' && title.indexOf('творож') !== -1) return true;
      if (needle === 'орех') {
        var nutHit = title.indexOf('миндал') !== -1 || title.indexOf('фундук') !== -1 ||
          ings.some(function (n) { return n.indexOf('миндал') !== -1 || n.indexOf('фундук') !== -1 || n.indexOf('кешью') !== -1; });
        if (nutHit) return true;
      }
      if (title.indexOf(needle) !== -1) return true;
      for (var m = 0; m < ings.length; m++) {
        if (ings[m].indexOf(needle) !== -1) return true;
        if (needle === 'творог' && ings[m].indexOf('творож') !== -1) return true;
      }
    }
    return false;
  }

  function filterRecipes(recipes, prefs) {
    var p = normalizePrefs(prefs);
    var activeSeason = getActiveSeason(p.season);
    return (recipes || []).filter(function (recipe) {
      var tags = recipe.tags || [];
      if (p.vegetarian && tags.indexOf('vegetarian') === -1) return false;
      if (p.dairyFree && tags.indexOf('dairy-free') === -1) return false;
      if (p.quickOnly && recipe.timeMin > 15) return false;
      if (Array.isArray(recipe.seasons) && recipe.seasons.length > 0 && recipe.seasons.indexOf(activeSeason) === -1) return false;
      if (isRecipeExcluded(recipe, p.excludedIngredients)) return false;
      if (p.dislikedRecipes.length > 0 && p.dislikedRecipes.indexOf(recipe.id) !== -1) return false;
      return true;
    });
  }

  function pickPoolForCategory(allRecipes, categoryOrList, prefs) {
    var cats = Array.isArray(categoryOrList) ? categoryOrList : [categoryOrList];
    var byCategory = (allRecipes || []).filter(function (r) {
      return cats.indexOf(r.category) !== -1;
    });
    var filtered = filterRecipes(byCategory, prefs);
    if (filtered.length > 0) {
      return { pool: filtered, relaxed: false };
    }
    return { pool: byCategory, relaxed: true };
  }

  function isBatchSlot(slot, prefs) {
    if (slot === 'fruit' || slot === 'salad' || slot === 'dessert') return false;
    if (prefs.prepDays <= 1) return false;
    if (prefs.prepAllMeals) return true;
    return slot === 'lunch' || slot === 'dinner';
  }

  function assignSlotBlocks(basePool, blocks, opts) {
    var shuffled = shuffleArray(basePool);
    var nonFish = shuffled.filter(function (r) {
      return !r || r.proteinType !== 'fish';
    });
    var avoidFishLong = !!(opts && opts.avoidFishOnLongBlocks);
    var assigned = [];
    var idx = 0;

    for (var b = 0; b < blocks.length; b++) {
      if (shuffled.length === 0) {
        assigned.push(null);
        continue;
      }
      var isLongBlock = avoidFishLong && blocks[b].length >= 3;
      var activePool = (isLongBlock && nonFish.length > 0) ? nonFish : shuffled;
      var prevId = b > 0 && assigned[b - 1] ? assigned[b - 1].id : null;
      var chosen = null;

      for (var tries = 0; tries < activePool.length; tries++) {
        var candidate = activePool[(idx + tries) % activePool.length];
        if (!prevId || activePool.length < 2 || candidate.id !== prevId) {
          chosen = candidate;
          idx = (idx + tries + 1) % activePool.length;
          break;
        }
      }
      if (!chosen) {
        chosen = activePool[0];
      }
      assigned.push(chosen);
    }

    var dayRecipes = new Array(7);
    for (var k = 0; k < blocks.length; k++) {
      var recipe = assigned[k];
      for (var d = 0; d < blocks[k].length; d++) {
        dayRecipes[blocks[k][d]] = recipe;
      }
    }
    return dayRecipes;
  }

  function getRecipeNutritionNotes(recipe) {
    var notes = [];
    if (!recipe || !Array.isArray(recipe.ingredients)) return notes;
    var names = recipe.ingredients.map(function (i) {
      return String((i && i.name) || '').toLowerCase();
    }).join(' | ');
    if (/(говядин|гречк|чечевиц|фасоль отварная)/.test(names)) {
      notes.push({
        type: 'iron',
        icon: '🩸',
        text: 'Железо (норма для женщин 18 мг/д): сочетайте с овощами или лимонным соком (витамин C усиливает усвоение), а чай и кофе лучше через 30–40 мин после еды.'
      });
    }
    if (/(соевый соус|огурец соленый|тунец в собственном соку)/.test(names)) {
      notes.push({
        type: 'sodium',
        icon: '🧂',
        text: 'Контроль натрия (<2300 мг/д): в составе уже есть соленый продукт — досаливайте блюдо минимально.'
      });
    }
    if (/(фасоль отварная|чечевиц)/.test(names)) {
      notes.push({
        type: 'legumes',
        icon: '🌿',
        text: 'Бобовые + зелень: свежий укроп, петрушка или кинза улучшают пищеварение и снижают метеоризм; консервированную фасоль промывайте водой.'
      });
    }
    return notes;
  }

  function computeWeekNutritionInsights(plan, recipeMap) {
    var groups = { green: false, red: false, orange: false, purple: false, white: false };
    var ironDays = 0;
    var calciumDays = 0;
    var potassiumDays = 0;
    if (!plan || !Array.isArray(plan.days)) {
      return {
        rainbow: { count: 0, total: 5, groups: groups },
        micronutrients: { ironDays: 0, calciumDays: 0, potassiumDays: 0 }
      };
    }
    var colorRe = {
      green: /(огурец|капуста свежая|стручковая фасоль|салат листовой|зелень свежая|кабачок|киви)/,
      red: /(томат|перец болгарский|яблоко|редис)/,
      orange: /(морковь|тыква|апельсин|мандарин|грейпфрут|хурма|персик|банан|груша)/,
      purple: /(свекла|ягоды|сливы)/,
      white: /(лук репчатый|чеснок|цветная капуста|шампиньоны|картофель)/
    };
    var ironRe = /(говядин|гречк|чечевиц|фасоль отварная)/;
    var calciumRe = /(творог|йогурт|сыр легкий|молоко|капуста свежая)/;
    var potassiumRe = /(картофель|банан|фасоль отварная|чечевиц|томат|свекла|тыква)/;

    plan.days.forEach(function (day) {
      if (!day || !day.meals) return;
      var dayIron = false, dayCa = false, dayK = false;
      Object.keys(day.meals).forEach(function (slot) {
        var r = recipeMap[day.meals[slot]];
        if (!r || !Array.isArray(r.ingredients)) return;
        r.ingredients.forEach(function (ing) {
          var n = String((ing && ing.name) || '').toLowerCase();
          if (!n) return;
          if (!groups.green && colorRe.green.test(n)) groups.green = true;
          if (!groups.red && colorRe.red.test(n)) groups.red = true;
          if (!groups.orange && colorRe.orange.test(n)) groups.orange = true;
          if (!groups.purple && colorRe.purple.test(n)) groups.purple = true;
          if (!groups.white && colorRe.white.test(n)) groups.white = true;
          if (!dayIron && ironRe.test(n)) dayIron = true;
          if (!dayCa && calciumRe.test(n)) dayCa = true;
          if (!dayK && potassiumRe.test(n)) dayK = true;
        });
      });
      if (dayIron) ironDays += 1;
      if (dayCa) calciumDays += 1;
      if (dayK) potassiumDays += 1;
    });

    var count = (groups.green ? 1 : 0) + (groups.red ? 1 : 0) + (groups.orange ? 1 : 0) +
      (groups.purple ? 1 : 0) + (groups.white ? 1 : 0);

    return {
      rainbow: { count: count, total: 5, groups: groups },
      micronutrients: { ironDays: ironDays, calciumDays: calciumDays, potassiumDays: potassiumDays }
    };
  }

  function buildRecipeMap(recipes) {
    var map = {};
    (recipes || []).forEach(function (r) {
      map[r.id] = r;
    });
    return map;
  }

  function computeDayTotals(dayPlan, recipeMap) {
    var totals = { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 };
    if (!dayPlan || !dayPlan.meals) return totals;

    Object.keys(dayPlan.meals).forEach(function (slot) {
      var id = dayPlan.meals[slot];
      var recipe = id ? recipeMap[id] : null;
      if (!recipe) return;
      totals.calories += Number(recipe.calories) || 0;
      totals.protein += Number(recipe.protein) || 0;
      totals.fat += Number(recipe.fat) || 0;
      totals.carbs += Number(recipe.carbs) || 0;
      totals.fiber += Number(recipe.fiber) || 0;
    });

    totals.calories = Math.round(totals.calories);
    totals.protein = Math.round(totals.protein * 10) / 10;
    totals.fat = Math.round(totals.fat * 10) / 10;
    totals.carbs = Math.round(totals.carbs * 10) / 10;
    totals.fiber = Math.round(totals.fiber * 10) / 10;
    return totals;
  }

  function computePersonDayScale(dayPlan, recipeMap, person, prefs) {
    var p = normalizePrefs(prefs);
    var norm = calculatePersonNorm(person, p.balanceGoal);
    var baseTotals = computeDayTotals(dayPlan, recipeMap);
    var baseCal = baseTotals.calories || 1;
    var rawScale = norm.targetCalories / baseCal;
    if (rawScale < 0.65) rawScale = 0.65;
    if (rawScale > 2.8) rawScale = 2.8;
    var scale = Math.round(rawScale * 20) / 20;
    return { scale: scale, norm: norm };
  }

  function computeDayBalance(dayPlan, recipeMap, prefs, person) {
    var p = normalizePrefs(prefs);
    var goal = getGoalProfile(p.balanceGoal);
    var baseTotals = computeDayTotals(dayPlan, recipeMap);

    var scale = 1;
    var targetCalories = p.targetCalories;
    var fiberTarget = goal.fiberTarget;
    var personNorm = null;

    if (person) {
      var scaledInfo = computePersonDayScale(dayPlan, recipeMap, person, p);
      scale = scaledInfo.scale;
      personNorm = scaledInfo.norm;
      targetCalories = personNorm.targetCalories;
      fiberTarget = personNorm.fiberTarget;
    }

    var totals = {
      calories: Math.round(baseTotals.calories * scale),
      protein: Math.round(baseTotals.protein * scale * 10) / 10,
      fat: Math.round(baseTotals.fat * scale * 10) / 10,
      carbs: Math.round(baseTotals.carbs * scale * 10) / 10,
      fiber: Math.round(baseTotals.fiber * scale * 10) / 10
    };

    var pCal = totals.protein * 4;
    var fCal = totals.fat * 9;
    var cCal = totals.carbs * 4;
    var macroCal = pCal + fCal + cCal;

    var proteinPct = macroCal > 0 ? Math.round((pCal / macroCal) * 100) : 0;
    var fatPct = macroCal > 0 ? Math.round((fCal / macroCal) * 100) : 0;
    var carbsPct = macroCal > 0 ? Math.max(0, 100 - proteinPct - fatPct) : 0;

    var veggiesMeals = 0;
    var hasComplexCarbs = false;
    var hasHealthyFats = false;
    var lunchType = null;
    var dinnerType = null;
    var baseProduceG = 0;

    if (dayPlan && dayPlan.meals) {
      Object.keys(dayPlan.meals).forEach(function (slot) {
        var r = recipeMap[dayPlan.meals[slot]];
        if (!r) return;
        if (r.hasVeggies) veggiesMeals += 1;
        if (r.hasComplexCarbs) hasComplexCarbs = true;
        if (r.hasHealthyFats) hasHealthyFats = true;
        if (slot === 'lunch') lunchType = r.proteinType || null;
        if (slot === 'dinner') dinnerType = r.proteinType || null;
        if (Array.isArray(r.ingredients)) {
          r.ingredients.forEach(function (ing) {
            if (!ing || ing.unit !== 'г' || !(Number(ing.amount) > 0)) return;
            if (ing.aisle !== 'produce' && ing.aisle !== 'fruits') return;
            if (String(ing.name || '').toLowerCase() === 'картофель') return;
            baseProduceG += Number(ing.amount);
          });
        }
      });
    }
    var produceGrams = Math.round((baseProduceG * scale) / 10) * 10;
    var produceOk = produceGrams >= 400;

    var pDiff = Math.abs(proteinPct - goal.proteinPct);
    var fDiff = Math.abs(fatPct - goal.fatPct);
    var cDiff = Math.abs(carbsPct - goal.carbsPct);

    var macrosOk = pDiff <= 8 && fDiff <= 8 && cDiff <= 10;
    var fiberOk = totals.fiber >= Math.round(fiberTarget * 0.8);
    var plateOk = veggiesMeals >= 2 && hasComplexCarbs && hasHealthyFats;
    var animalTypes = { poultry: true, fish: true, meat: true };
    var isSameLD = !!(p.sameLunchDinner && dayPlan && dayPlan.meals && dayPlan.meals.lunch && dayPlan.meals.lunch === dayPlan.meals.dinner);
    var varietyOk = isSameLD
      ? true
      : !(lunchType && dinnerType && animalTypes[lunchType] && lunchType === dinnerType);

    var macroPenalty = (pDiff + fDiff + cDiff) * 0.9;
    var macroPts = Math.max(0, 40 - macroPenalty);
    var fiberRatio = Math.min(1, totals.fiber / (fiberTarget || 25));
    var fiberPts = fiberRatio * 25;
    var platePts = (Math.min(2, veggiesMeals) / 2) * 8 + (hasComplexCarbs ? 6 : 0) + (hasHealthyFats ? 6 : 0);
    var calDiff = Math.abs(totals.calories - targetCalories);
    var calPts = Math.max(0, 15 - (calDiff / Math.max(100, targetCalories * 0.3)) * 15);
    var varietyPenalty = varietyOk ? 0 : 8;

    var balanceScore = Math.max(0, Math.min(100, Math.round(macroPts + fiberPts + platePts + calPts - varietyPenalty)));

    var tip = null;
    if (balanceScore < 85) {
      if (!fiberOk) {
        tip = 'Мало клетчатки (' + totals.fiber + ' г из ' + fiberTarget + ' г) — добавьте салат, ягоды или цельнозерновой тост.';
      } else if (!hasComplexCarbs) {
        tip = 'Добавьте сложные углеводы (гречку, овсянку, бурый рис или булгур) для ровной энергии.';
      } else if (!hasHealthyFats) {
        tip = 'Включите источник полезных жиров (оливковое масло, орехи, семена или рыбу).';
      } else if (!varietyOk) {
        tip = 'Обед и ужин из одного вида мяса — замените один из них на рыбу или растительный белок.';
      } else if (fDiff > 8 && fatPct > goal.fatPct) {
        tip = 'Жиров чуть выше нормы (' + fatPct + '% при цели ' + goal.fatPct + '%) — выберите более легкий ужин или замените блюдо на более легкое.';
      } else if (pDiff > 8 && proteinPct < goal.proteinPct) {
        tip = 'Белка меньше цели (' + proteinPct + '% при цели ' + goal.proteinPct + '%) — добавьте творог, рыбу или птицу.';
      }
    }

    return {
      calories: totals.calories,
      protein: totals.protein,
      fat: totals.fat,
      carbs: totals.carbs,
      fiber: totals.fiber,
      proteinPct: proteinPct,
      fatPct: fatPct,
      carbsPct: carbsPct,
      portionScale: scale,
      personNorm: personNorm,
      target: {
        calories: targetCalories,
        proteinPct: goal.proteinPct,
        fatPct: goal.fatPct,
        carbsPct: goal.carbsPct,
        fiberTarget: fiberTarget
      },
      balanceScore: balanceScore,
      checks: {
        macrosOk: macrosOk,
        fiberOk: fiberOk,
        plateOk: plateOk,
        varietyOk: varietyOk,
        veggiesMeals: veggiesMeals,
        produceGrams: produceGrams,
        produceOk: produceOk,
        hasComplexCarbs: hasComplexCarbs,
        hasHealthyFats: hasHealthyFats
      },
      tip: tip
    };
  }

  function computeWeekBalance(plan, recipeMap, prefs, person) {
    var emptyCounts = { fish: 0, poultry: 0, meat: 0, dairy_egg: 0, plant: 0 };
    if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) {
      return {
        avgCalories: 0,
        avgProtein: 0,
        avgFat: 0,
        avgCarbs: 0,
        avgFiber: 0,
        avgProteinPct: 0,
        avgFatPct: 0,
        avgCarbsPct: 0,
        avgScore: 0,
        proteinCounts: emptyCounts,
        fishMeals: 0,
        soupDays: 0
      };
    }

    var sumCal = 0, sumP = 0, sumF = 0, sumC = 0, sumFib = 0, sumScore = 0;
    var counts = { fish: 0, poultry: 0, meat: 0, dairy_egg: 0, plant: 0 };
    var soupDays = 0;

    plan.days.forEach(function (day) {
      var b = computeDayBalance(day, recipeMap, prefs, person);
      sumCal += b.calories;
      sumP += b.protein;
      sumF += b.fat;
      sumC += b.carbs;
      sumFib += b.fiber;
      sumScore += b.balanceScore;

      var dayHasSoup = false;
      Object.keys(day.meals).forEach(function (slot) {
        var r = recipeMap[day.meals[slot]];
        if (slot !== 'salad' && r && r.proteinType && counts.hasOwnProperty(r.proteinType)) {
          counts[r.proteinType] += 1;
        }
        if ((slot === 'lunch' || slot === 'dinner') && r && Array.isArray(r.tags) && r.tags.indexOf('soup') !== -1) {
          dayHasSoup = true;
        }
      });
      if (dayHasSoup) soupDays += 1;
    });

    var n = plan.days.length;
    var pCal = sumP * 4;
    var fCal = sumF * 9;
    var cCal = sumC * 4;
    var mCal = pCal + fCal + cCal;
    var avgProteinPct = mCal > 0 ? Math.round((pCal / mCal) * 100) : 0;
    var avgFatPct = mCal > 0 ? Math.round((fCal / mCal) * 100) : 0;
    var avgCarbsPct = mCal > 0 ? Math.max(0, 100 - avgProteinPct - avgFatPct) : 0;

    return {
      avgCalories: Math.round(sumCal / n),
      avgProtein: Math.round((sumP / n) * 10) / 10,
      avgFat: Math.round((sumF / n) * 10) / 10,
      avgCarbs: Math.round((sumC / n) * 10) / 10,
      avgFiber: Math.round((sumFib / n) * 10) / 10,
      avgProteinPct: avgProteinPct,
      avgFatPct: avgFatPct,
      avgCarbsPct: avgCarbsPct,
      avgScore: Math.round(sumScore / n),
      proteinCounts: counts,
      fishMeals: counts.fish,
      soupDays: soupDays
    };
  }

  function computeDayCombinedInfo(dayPlan, recipeMap, prefs) {
    var p = normalizePrefs(prefs);
    var peopleList = p.people || DEFAULT_PEOPLE;
    var entries = peopleList.map(function (per) {
      var bal = computeDayBalance(dayPlan, recipeMap, p, per);
      return {
        person: per,
        scale: bal.portionScale,
        norm: bal.personNorm,
        balance: bal
      };
    });

    var rawTotalScale = entries.reduce(function (sum, e) { return sum + e.scale; }, 0);
    var totalScale = Math.round(rawTotalScale * 100) / 100;

    var usedPct = 0;
    entries.forEach(function (e, idx) {
      if (idx === entries.length - 1) {
        e.sharePct = Math.max(0, 100 - usedPct);
      } else {
        e.sharePct = rawTotalScale > 0 ? Math.round((e.scale / rawTotalScale) * 100) : Math.round(100 / entries.length);
        usedPct += e.sharePct;
      }
    });

    var avgScore = Math.round(entries.reduce(function (s, e) { return s + e.balance.balanceScore; }, 0) / entries.length);
    var primary = entries[0].balance;

    return {
      totalScale: totalScale,
      people: entries,
      avgScore: avgScore,
      proteinPct: primary.proteinPct,
      fatPct: primary.fatPct,
      carbsPct: primary.carbsPct,
      target: primary.target,
      checks: primary.checks,
      tip: primary.tip
    };
  }

  /**
   * Build a 7-day balanced meal plan optimizing WHO macro ratios, daily fiber,
   * Harvard plate pillars, ALL people norms together, protein diversity, and batch prep blocks.
   */
  function generateWeeklyPlan(recipes, prefs, lockedContext) {
    var p = normalizePrefs(prefs);
    var recipeMap = buildRecipeMap(recipes);
    var slots = ['breakfast', 'lunch', 'dinner'];
    if (p.includeDinnerSalad) slots.push('salad');
    if (p.includeFruits) slots.push('fruit');

    var prevDays = lockedContext && lockedContext.prevPlan && Array.isArray(lockedContext.prevPlan.days)
      ? lockedContext.prevPlan.days
      : null;
    var lockedMap = (lockedContext && lockedContext.lockedMeals) || null;
    var memHistory = lockedContext && lockedContext.mealHistory ? lockedContext.mealHistory : null;
    var memStatus = memHistory ? getMonthlyBalanceStatus(memHistory, new Date()) : null;

    var categoryPools = {};
    var relaxedCategories = [];
    ['breakfast', 'lunch', 'dinner', 'salad', 'fruit'].forEach(function (cat) {
      var res = pickPoolForCategory(recipes, cat, p);
      categoryPools[cat] = res.pool;
      if (res.relaxed) relaxedCategories.push(cat);
    });
    if (p.sameLunchDinner) {
      var mainRes = pickPoolForCategory(recipes, ['lunch', 'dinner'], p);
      var heartyPool = mainRes.pool.filter(function (r) { return !r.lightOnly; });
      categoryPools.lunch_dinner = heartyPool.length >= 5 ? heartyPool : mainRes.pool;
      if (mainRes.relaxed && relaxedCategories.indexOf('lunch') === -1) {
        relaxedCategories.push('lunch');
      }
    }

    var soupPool = p.sameLunchDinner ? (categoryPools.lunch_dinner || []) : (categoryPools.lunch || []);
    var hasSoupsAvailable = soupPool.some(function (r) {
      return Array.isArray(r.tags) && r.tags.indexOf('soup') !== -1;
    });
    var mainPool = p.sameLunchDinner
      ? (categoryPools.lunch_dinner || [])
      : (categoryPools.lunch || []).concat(categoryPools.dinner || []);
    var hasNonPoultryMains = mainPool.some(function (r) {
      return r && r.proteinType && r.proteinType !== 'poultry';
    });
    var hasMeatMains = mainPool.some(function (r) {
      return r && r.proteinType === 'meat';
    });
    var hasNonMeatMains = mainPool.some(function (r) {
      return r && r.proteinType && r.proteinType !== 'meat';
    });

    var daysDef = PPApp.DAYS || [
      { id: 'mon' }, { id: 'tue' }, { id: 'wed' }, { id: 'thu' }, { id: 'fri' }, { id: 'sat' }, { id: 'sun' }
    ];

    var bestDays = null;
    var bestFitness = -Infinity;

    for (var attempt = 0; attempt < 120; attempt++) {
      var slotDayRecipes = {};
      if (p.sameLunchDinner) {
        var bBlocks = isBatchSlot('breakfast', p) ? getPrepBlocks(p.prepDays) : getPrepBlocks(1);
        slotDayRecipes.breakfast = assignSlotBlocks(categoryPools.breakfast, bBlocks);

        var mainBlocks = isBatchSlot('lunch', p) ? getPrepBlocks(p.prepDays) : getPrepBlocks(1);
        var mainAssigned = assignSlotBlocks(categoryPools.lunch_dinner, mainBlocks, { avoidFishOnLongBlocks: true });
        slotDayRecipes.lunch = mainAssigned;
        slotDayRecipes.dinner = mainAssigned;

        if (p.includeDinnerSalad) {
          slotDayRecipes.salad = assignSlotBlocks(categoryPools.salad, getPrepBlocks(1));
        }
        if (p.includeFruits) {
          slotDayRecipes.fruit = assignSlotBlocks(categoryPools.fruit, getPrepBlocks(1));
        }
      } else {
        slots.forEach(function (slot) {
          var cat = slot;
          var blocks = isBatchSlot(slot, p) ? getPrepBlocks(p.prepDays) : getPrepBlocks(1);
          var slotOpts = (slot === 'lunch' || slot === 'dinner') ? { avoidFishOnLongBlocks: true } : null;
          slotDayRecipes[slot] = assignSlotBlocks(categoryPools[cat], blocks, slotOpts);
        });
      }

      var candidateDays = [];
      for (var d = 0; d < 7; d++) {
        var dayMeals = {};
        if (p.sameLunchDinner) {
          var bLocked = prevDays && lockedMap && lockedMap[d + ':breakfast'] && prevDays[d] && prevDays[d].meals
            ? prevDays[d].meals.breakfast
            : null;
          if (bLocked && recipeMap[bLocked]) {
            dayMeals.breakfast = bLocked;
          } else {
            dayMeals.breakfast = slotDayRecipes.breakfast[d] ? slotDayRecipes.breakfast[d].id : null;
          }
          var prevDayMeals = prevDays && prevDays[d] && prevDays[d].meals ? prevDays[d].meals : null;
          var lockedLunchId = lockedMap && lockedMap[d + ':lunch'] && prevDayMeals && recipeMap[prevDayMeals.lunch]
            ? prevDayMeals.lunch
            : null;
          var lockedDinnerId = lockedMap && lockedMap[d + ':dinner'] && prevDayMeals && recipeMap[prevDayMeals.dinner]
            ? prevDayMeals.dinner
            : null;
          var fallbackMain = slotDayRecipes.lunch[d] ? slotDayRecipes.lunch[d].id : null;
          if (lockedLunchId && lockedDinnerId) {
            dayMeals.lunch = lockedLunchId;
            dayMeals.dinner = lockedDinnerId;
          } else if (lockedLunchId) {
            dayMeals.lunch = lockedLunchId;
            dayMeals.dinner = lockedLunchId;
          } else if (lockedDinnerId) {
            dayMeals.lunch = lockedDinnerId;
            dayMeals.dinner = lockedDinnerId;
          } else {
            dayMeals.lunch = fallbackMain;
            dayMeals.dinner = fallbackMain;
          }
          ['salad', 'fruit'].forEach(function (extraSlot) {
            if (slots.indexOf(extraSlot) === -1) return;
            var eLocked = prevDays && lockedMap && lockedMap[d + ':' + extraSlot] && prevDays[d] && prevDays[d].meals
              ? prevDays[d].meals[extraSlot]
              : null;
            if (eLocked && recipeMap[eLocked]) {
              dayMeals[extraSlot] = eLocked;
            } else {
              var eRec = slotDayRecipes[extraSlot][d] || null;
              dayMeals[extraSlot] = eRec ? eRec.id : null;
            }
          });
        } else {
          slots.forEach(function (slot) {
            var lockedId = prevDays && lockedMap && lockedMap[d + ':' + slot] && prevDays[d] && prevDays[d].meals
              ? prevDays[d].meals[slot]
              : null;
            if (lockedId && recipeMap[lockedId]) {
              dayMeals[slot] = lockedId;
            } else {
              var recipe = slotDayRecipes[slot][d] || null;
              dayMeals[slot] = recipe ? recipe.id : null;
            }
          });
        }
        candidateDays.push({
          dayId: daysDef[d].id,
          meals: dayMeals
        });
      }

      var tempPlan = { days: candidateDays };
      var totalPersonScore = 0;
      var refStats = null;
      p.people.forEach(function (per) {
        var st = computeWeekBalance(tempPlan, recipeMap, p, per);
        totalPersonScore += st.avgScore;
        if (!refStats) refStats = st;
      });
      var weekStats = refStats || computeWeekBalance(tempPlan, recipeMap, p);
      var fitness = (totalPersonScore / p.people.length) * 7;

      if (!p.vegetarian) {
        if (weekStats.fishMeals >= 2) {
          fitness += 25;
        } else if (weekStats.fishMeals === 1) {
          fitness += 10;
        } else {
          fitness -= 25;
        }
      }

      var activeProteinKinds = Object.keys(weekStats.proteinCounts).filter(function (k) {
        return weekStats.proteinCounts[k] > 0;
      }).length;
      fitness += activeProteinKinds * 6;

      if (hasSoupsAvailable) {
        if (weekStats.soupDays >= 2 && weekStats.soupDays <= 4) {
          fitness += 28;
        } else if (weekStats.soupDays === 1) {
          fitness += 12;
        } else if (weekStats.soupDays === 0) {
          fitness -= 30;
        } else {
          fitness -= 10;
        }
      }

      if (hasNonPoultryMains && !p.vegetarian) {
        var poultryDays = 0;
        var adjacentPoultryPairs = 0;
        var prevDayPoultry = false;
        for (var pdIdx = 0; pdIdx < candidateDays.length; pdIdx++) {
          var dm = candidateDays[pdIdx].meals || {};
          var lunchR = dm.lunch ? recipeMap[dm.lunch] : null;
          var dinnerR = dm.dinner ? recipeMap[dm.dinner] : null;
          var dayHasPoultry = !!((lunchR && lunchR.proteinType === 'poultry') || (dinnerR && dinnerR.proteinType === 'poultry'));
          if (dayHasPoultry) {
            poultryDays += 1;
            if (prevDayPoultry) adjacentPoultryPairs += 1;
          }
          prevDayPoultry = dayHasPoultry;
        }
        if (poultryDays >= 1 && poultryDays <= 3) {
          fitness += 24;
        } else if (poultryDays === 4) {
          fitness -= 18;
        } else if (poultryDays >= 5) {
          fitness -= 45 + (poultryDays - 5) * 20;
        }
        if (p.prepDays === 1) {
          fitness -= adjacentPoultryPairs * 4;
        }
      }

      if (hasMeatMains && hasNonMeatMains && !p.vegetarian) {
        var meatDays = 0;
        var meatMeals = 0;
        var meatBlocks = 0;
        var prevMeatLunchId = null;
        for (var mdIdx = 0; mdIdx < candidateDays.length; mdIdx++) {
          var mdm = candidateDays[mdIdx].meals || {};
          var mLunchR = mdm.lunch ? recipeMap[mdm.lunch] : null;
          var mDinnerR = mdm.dinner ? recipeMap[mdm.dinner] : null;
          var lunchIsMeat = !!(mLunchR && mLunchR.proteinType === 'meat');
          var dinnerIsMeat = !!(mDinnerR && mDinnerR.proteinType === 'meat');
          if (lunchIsMeat) meatMeals += 1;
          if (dinnerIsMeat) meatMeals += 1;
          if (lunchIsMeat || dinnerIsMeat) {
            meatDays += 1;
            var curMeatId = lunchIsMeat ? mdm.lunch : mdm.dinner;
            if (!prevMeatLunchId || prevMeatLunchId !== curMeatId) {
              meatBlocks += 1;
            }
            prevMeatLunchId = curMeatId;
          } else {
            prevMeatLunchId = null;
          }
        }
        if (p.sameLunchDinner) {
          if (p.prepDays === 1) {
            if (meatDays === 1) {
              fitness += 28;
            } else if (meatDays === 0) {
              fitness -= 12;
            } else {
              fitness -= 55 + (meatDays - 2) * 30;
            }
          } else {
            if (meatBlocks === 1 && meatDays === 1) {
              fitness += 28;
            } else if (meatBlocks === 1 && meatDays === 2) {
              fitness += 20;
            } else if (meatBlocks === 1 && meatDays >= 3) {
              fitness += 12;
            } else if (meatBlocks === 0) {
              fitness -= 12;
            } else {
              fitness -= 55 + (meatBlocks - 2) * 30;
            }
          }
        } else {
          if (meatMeals === 1) {
            fitness += 28;
          } else if (meatMeals === 0) {
            fitness -= 12;
          } else {
            fitness -= 50 + (meatMeals - 2) * 25;
          }
        }
      }

      var insights = computeWeekNutritionInsights(tempPlan, recipeMap);
      fitness += insights.rainbow.count * 2;

      if (memStatus) {
        var usedIds = {};
        var richCount = 0;
        var richSet = { d20: 1, d24: 1, d25: 1, l25: 1, b30: 1 };
        candidateDays.forEach(function (cd) {
          var cm = cd.meals || {};
          ['breakfast', 'lunch', 'dinner'].forEach(function (sl) {
            var rid = cm[sl];
            if (!rid || usedIds[rid]) return;
            usedIds[rid] = true;
            var w = memStatus.recentRecipeWeights[rid] || 0;
            if (w > 0) fitness -= w * 18;
            if (richSet[rid]) richCount += 1;
          });
        });
        if (memStatus.needsLighterBalance) {
          if (weekStats.fishMeals >= 2) fitness += 10;
          if (weekStats.soupDays >= 3) fitness += 8;
          fitness -= richCount * 10;
        }
        if (memStatus.recentRedMeatOffPlan && weekStats.proteinCounts.meat > 0) {
          fitness -= 10;
        }
      }

      if (fitness > bestFitness) {
        bestFitness = fitness;
        bestDays = candidateDays;
      }
    }

    return {
      generatedAt: new Date().toISOString(),
      balanceGoal: p.balanceGoal,
      targetCalories: p.targetCalories,
      peopleCount: p.people.length,
      prepDays: p.prepDays,
      prepAllMeals: p.prepAllMeals,
      sameLunchDinner: !!p.sameLunchDinner,
      includeDinnerSalad: !!p.includeDinnerSalad,
      includeFruits: !!p.includeFruits,
      relaxedCategories: relaxedCategories,
      days: bestDays
    };
  }

  function getSlotBatchInfo(plan, dayIndex, slot) {
    var daysMeta = PPApp.DAYS || [
      { short: 'Пн' }, { short: 'Вт' }, { short: 'Ср' },
      { short: 'Чт' }, { short: 'Пт' }, { short: 'Сб' }, { short: 'Вс' }
    ];
    var isCombinedSlot = slot === 'lunch_dinner';
    var mealsPerDay = isCombinedSlot ? 2 : 1;
    if (slot === 'fruit' || slot === 'salad' || slot === 'dessert') {
      var shortDay = (daysMeta[dayIndex] && daysMeta[dayIndex].short) || '';
      return {
        isBatch: false,
        isCookDay: true,
        span: 1,
        mealsPerDay: 1,
        startDay: dayIndex,
        endDay: dayIndex,
        cookDayShort: shortDay,
        rangeLabel: shortDay
      };
    }
    if (!plan || !Array.isArray(plan.days) || !plan.days[dayIndex]) {
      return {
        isBatch: false,
        isCookDay: true,
        span: 1,
        mealsPerDay: mealsPerDay,
        startDay: dayIndex,
        endDay: dayIndex,
        cookDayShort: (daysMeta[dayIndex] && daysMeta[dayIndex].short) || '',
        rangeLabel: (daysMeta[dayIndex] && daysMeta[dayIndex].short) || ''
      };
    }

    var dayMeals = plan.days[dayIndex].meals || {};
    var recipeId = isCombinedSlot ? dayMeals.lunch : dayMeals[slot];
    if (!recipeId || (isCombinedSlot && dayMeals.dinner !== recipeId)) {
      return {
        isBatch: false,
        isCookDay: true,
        span: 1,
        mealsPerDay: mealsPerDay,
        startDay: dayIndex,
        endDay: dayIndex,
        cookDayShort: (daysMeta[dayIndex] && daysMeta[dayIndex].short) || '',
        rangeLabel: (daysMeta[dayIndex] && daysMeta[dayIndex].short) || ''
      };
    }

    var startDay = dayIndex;
    while (startDay > 0) {
      var prevMeals = plan.days[startDay - 1].meals || {};
      var prevMatch = isCombinedSlot
        ? (prevMeals.lunch === recipeId && prevMeals.dinner === recipeId)
        : (prevMeals[slot] === recipeId);
      if (!prevMatch) break;
      startDay -= 1;
    }

    var endDay = dayIndex;
    while (endDay < plan.days.length - 1) {
      var nextMeals = plan.days[endDay + 1].meals || {};
      var nextMatch = isCombinedSlot
        ? (nextMeals.lunch === recipeId && nextMeals.dinner === recipeId)
        : (nextMeals[slot] === recipeId);
      if (!nextMatch) break;
      endDay += 1;
    }

    var span = endDay - startDay + 1;
    var startShort = (daysMeta[startDay] && daysMeta[startDay].short) || '';
    var endShort = (daysMeta[endDay] && daysMeta[endDay].short) || '';

    return {
      isBatch: span > 1,
      isCookDay: dayIndex === startDay,
      span: span,
      mealsPerDay: mealsPerDay,
      startDay: startDay,
      endDay: endDay,
      cookDayShort: startShort,
      rangeLabel: span > 1 ? startShort + '–' + endShort : startShort
    };
  }

  function swapMeal(plan, dayIndex, slot, recipes, prefs) {
    if (!plan || !plan.days || !plan.days[dayIndex]) return plan;
    var p = normalizePrefs(prefs);
    var dayMeals = plan.days[dayIndex].meals || {};
    var isCombined = slot === 'lunch_dinner' ||
      (p.sameLunchDinner && (slot === 'lunch' || slot === 'dinner') && dayMeals.lunch && dayMeals.lunch === dayMeals.dinner);

    if (isCombined) {
      var currentIdC = dayMeals.lunch;
      var batchC = getSlotBatchInfo(plan, dayIndex, 'lunch_dinner');
      var resC = pickPoolForCategory(recipes, ['lunch', 'dinner'], p);
      var poolC = resC.pool.filter(function (r) {
        return r.id !== currentIdC;
      });
      var heartyPoolC = poolC.filter(function (r) { return !r.lightOnly; });
      if (heartyPoolC.length >= 4) {
        poolC = heartyPoolC;
      }
      if (batchC.span >= 3) {
        var nonFishPoolC = poolC.filter(function (r) { return !r || r.proteinType !== 'fish'; });
        if (nonFishPoolC.length > 0) {
          poolC = nonFishPoolC;
        }
      }
      if (poolC.length === 0) {
        poolC = (recipes || []).filter(function (r) {
          return (r.category === 'lunch' || r.category === 'dinner') && r.id !== currentIdC;
        });
      }
      if (poolC.length === 0) return plan;

      var prevAdjC = batchC.startDay > 0 ? plan.days[batchC.startDay - 1].meals.lunch : null;
      var nextAdjC = batchC.endDay < plan.days.length - 1 ? plan.days[batchC.endDay + 1].meals.lunch : null;
      var usedC = {};
      plan.days.forEach(function (day) {
        if (day.meals.lunch) usedC[day.meals.lunch] = true;
        if (day.meals.dinner) usedC[day.meals.dinner] = true;
      });
      var unusedC = poolC.filter(function (r) { return !usedC[r.id]; });
      var nonAdjC = (unusedC.length > 0 ? unusedC : poolC).filter(function (r) {
        return r.id !== prevAdjC && r.id !== nextAdjC;
      });
      var candC = nonAdjC.length > 0 ? nonAdjC : (unusedC.length > 0 ? unusedC : poolC);
      var chosenC = candC[Math.floor(Math.random() * candC.length)];

      var updatedDaysC = plan.days.map(function (day, idx) {
        if (idx < batchC.startDay || idx > batchC.endDay) return day;
        var nextMeals = Object.assign({}, day.meals, {
          lunch: chosenC.id,
          dinner: chosenC.id
        });
        return Object.assign({}, day, { meals: nextMeals });
      });

      return Object.assign({}, plan, { days: updatedDaysC });
    }

    var cat = (slot === 'snack' || slot === 'snack2') ? 'fruit' : slot;
    var currentId = plan.days[dayIndex].meals[slot];
    var batch = getSlotBatchInfo(plan, dayIndex, slot);

    var res = pickPoolForCategory(recipes, cat, p);
    var pool = res.pool.filter(function (r) {
      return r.id !== currentId;
    });
    if ((slot === 'lunch' || slot === 'dinner') && batch.span >= 3) {
      var nonFishPool = pool.filter(function (r) { return !r || r.proteinType !== 'fish'; });
      if (nonFishPool.length > 0) {
        pool = nonFishPool;
      }
    }

    if (pool.length === 0) {
      pool = (recipes || []).filter(function (r) {
        return r.category === cat && r.id !== currentId;
      });
    }
    if (pool.length === 0) return plan;

    var prevAdjId = batch.startDay > 0 ? plan.days[batch.startDay - 1].meals[slot] : null;
    var nextAdjId = batch.endDay < plan.days.length - 1 ? plan.days[batch.endDay + 1].meals[slot] : null;

    var usedIds = {};
    plan.days.forEach(function (day) {
      var rid = day.meals[slot];
      if (rid) usedIds[rid] = true;
    });

    var unused = pool.filter(function (r) {
      return !usedIds[r.id];
    });
    var nonAdjacent = (unused.length > 0 ? unused : pool).filter(function (r) {
      return r.id !== prevAdjId && r.id !== nextAdjId;
    });
    var candidates = nonAdjacent.length > 0 ? nonAdjacent : (unused.length > 0 ? unused : pool);
    var chosen = candidates[Math.floor(Math.random() * candidates.length)];

    var updatedDays = plan.days.map(function (day, idx) {
      if (idx < batch.startDay || idx > batch.endDay) return day;
      var nextMeals = Object.assign({}, day.meals);
      nextMeals[slot] = chosen.id;
      return Object.assign({}, day, { meals: nextMeals });
    });

    return Object.assign({}, plan, { days: updatedDays });
  }

  function setMeal(plan, dayIndex, slot, recipeId) {
    if (!plan || !plan.days || !plan.days[dayIndex]) return plan;
    var updatedDays = plan.days.map(function (day, idx) {
      if (idx !== dayIndex) return day;
      var nextMeals = Object.assign({}, day.meals);
      if (slot === 'lunch_dinner') {
        nextMeals.lunch = recipeId;
        nextMeals.dinner = recipeId;
      } else {
        nextMeals[slot] = recipeId;
      }
      return Object.assign({}, day, { meals: nextMeals });
    });
    return Object.assign({}, plan, { days: updatedDays });
  }

  function swapDays(plan, dayIdxA, dayIdxB) {
    if (!plan || !Array.isArray(plan.days)) return plan;
    var a = Math.round(Number(dayIdxA));
    var b = Math.round(Number(dayIdxB));
    if (isNaN(a) || isNaN(b) || a === b || a < 0 || b < 0 || a >= plan.days.length || b >= plan.days.length) {
      return plan;
    }
    var mealsA = Object.assign({}, plan.days[a].meals);
    var mealsB = Object.assign({}, plan.days[b].meals);
    var updatedDays = plan.days.map(function (day, idx) {
      if (idx === a) return Object.assign({}, day, { meals: mealsB });
      if (idx === b) return Object.assign({}, day, { meals: mealsA });
      return day;
    });
    return Object.assign({}, plan, { days: updatedDays });
  }

  function estimateRecipeWeightGrams(recipe) {
    if (!recipe || !Array.isArray(recipe.ingredients)) return 250;
    var total = 0;
    recipe.ingredients.forEach(function (ing) {
      var amt = Number(ing.amount) || 0;
      if (amt <= 0) return;
      var unit = String(ing.unit || 'г').trim().toLowerCase();
      var name = String(ing.name || '').toLowerCase();
      if (unit === 'г' || unit === 'мл') {
        total += amt;
      } else if (unit === 'шт') {
        total += (name.indexOf('яйц') !== -1 ? 55 : 120) * amt;
      } else if (unit === 'ст. л.' || unit === 'ст.л.') {
        total += 15 * amt;
      } else if (unit === 'ч. л.' || unit === 'ч.л.') {
        total += 5 * amt;
      }
    });
    return Math.max(50, Math.round(total));
  }

  function calculatePersonWaterGoal(person) {
    var p = normalizePerson(person, 0);
    var rawMl = p.weightKg * 30;
    var ml = Math.round(rawMl / 50) * 50;
    var glasses = Math.max(5, Math.round(rawMl / 250));
    return { ml: ml, glasses: glasses };
  }

  function formatNumber(val) {
    var rounded = Math.round(val * 10) / 10;
    return rounded % 1 === 0 ? String(Math.round(rounded)) : String(rounded);
  }

  function formatShopAmount(amount, unit, name) {
    var amt = Number(amount) || 0;
    var u = String(unit || 'г').trim();
    var uLow = u.toLowerCase();
    var nameLow = String(name || '').toLowerCase();
    if (amt <= 0 || uLow === 'по вкусу') return 'по вкусу';

    if (uLow === 'зубч') {
      return Math.ceil(amt) + ' зубч';
    }

    if (uLow === 'шт') {
      var qty = Math.ceil(amt);
      if (nameLow.indexOf('яйц') !== -1 && qty >= 8) {
        return qty + ' шт (' + Math.ceil(qty / 10) + ' дес.)';
      }
      return qty + ' шт';
    }

    if (uLow === 'г' || uLow === 'мл') {
      var rounded;
      if (amt < 30) {
        rounded = Math.max(5, Math.round(amt / 5) * 5);
      } else if (amt < 250) {
        rounded = Math.ceil(amt / 10) * 10;
      } else if (amt < 1000) {
        rounded = Math.ceil(amt / 50) * 50;
      } else {
        var bigUnit = uLow === 'г' ? 'кг' : 'л';
        var kgVal = Math.ceil((amt / 1000) / 0.05) * 0.05;
        var kgClean = Math.round(kgVal * 100) / 100;
        rounded = Math.round(kgClean * 1000);
        var packHintBig = '';
        if (uLow === 'г') {
          if (nameLow.indexOf('творог') !== -1) {
            packHintBig = ' (~' + Math.ceil(rounded / 200) + ' пач. по 200 г)';
          } else if (nameLow.indexOf('йогурт греческий') !== -1) {
            packHintBig = ' (~' + Math.ceil(rounded / 150) + ' бан. по 150 г)';
          } else if (nameLow.indexOf('тунец') !== -1) {
            packHintBig = ' (~' + Math.ceil(rounded / 185) + ' бан. по 185 г)';
          } else if (nameLow.indexOf('сыр легкий') !== -1) {
            packHintBig = ' (~' + Math.ceil(rounded / 200) + ' уп. по 200 г)';
          }
        }
        return String(kgClean) + ' ' + bigUnit + packHintBig;
      }

      var packHint = '';
      if (uLow === 'г') {
        if (nameLow.indexOf('творог') !== -1 && rounded >= 180) {
          packHint = ' (~' + Math.ceil(rounded / 200) + ' пач. по 200 г)';
        } else if (nameLow.indexOf('йогурт греческий') !== -1 && rounded >= 140) {
          packHint = ' (~' + Math.ceil(rounded / 150) + ' бан. по 150 г)';
        } else if (nameLow.indexOf('тунец') !== -1 && rounded >= 120) {
          packHint = ' (~' + Math.ceil(rounded / 185) + ' бан. по 185 г)';
        } else if (nameLow.indexOf('сыр легкий') !== -1 && rounded >= 180) {
          packHint = ' (~' + Math.ceil(rounded / 200) + ' уп. по 200 г)';
        }
      }
      return rounded + ' ' + u + packHint;
    }

    return formatNumber(amt) + ' ' + u;
  }

  function buildShoppingList(plan, recipeMap, manualItems, peopleOrCount, prefs, options) {
    var p = normalizePrefs(prefs);
    var opts = options || {};
    var smartRounding = opts.smartRounding !== false;
    var listMult = Math.max(1, Number(opts.multiplier) || 1);
    var peopleList = Array.isArray(peopleOrCount) && peopleOrCount.length > 0 ? peopleOrCount : null;
    var fixedCount = peopleList ? 1 : Math.max(1, Math.round(Number(peopleOrCount || (plan && plan.peopleCount) || 1)));
    var byKey = {};

    var daySet = null;
    if (Array.isArray(opts.dayIndices)) {
      daySet = {};
      opts.dayIndices.forEach(function (idx) {
        var n = Math.round(Number(idx));
        if (!isNaN(n) && n >= 0 && n < 7) daySet[n] = true;
      });
    }
    var skipSlots = (opts.skipSlots && typeof opts.skipSlots === 'object') ? opts.skipSlots : null;

    if (plan && Array.isArray(plan.days)) {
      plan.days.forEach(function (day, dayIdx) {
        if (daySet && !daySet[dayIdx]) return;
        if (!day || !day.meals) return;

        var dayMultiplier = fixedCount;
        if (peopleList) {
          dayMultiplier = peopleList.reduce(function (sum, person) {
            return sum + computePersonDayScale(day, recipeMap, person, p).scale;
          }, 0);
        }

        Object.keys(day.meals).forEach(function (slot) {
          if (skipSlots && skipSlots[dayIdx + ':' + slot]) return;
          var recipe = recipeMap[day.meals[slot]];
          if (!recipe || !Array.isArray(recipe.ingredients)) return;

          recipe.ingredients.forEach(function (ing) {
            var rawName = (ing.name || '').trim();
            if (!rawName) return;
            var key = rawName.toLowerCase();
            var unit = (ing.unit || '').trim() || 'г';
            var amount = Number(ing.amount) || 0;
            var aisle = ing.aisle || 'pantry';
            var isToTaste = amount <= 0 || unit.toLowerCase() === 'по вкусу';

            if (
              isToTaste &&
              aisle === 'pantry' &&
              /(соль|перец|спец|чеснок|паприк|трав|куркум|лавровый|зира)/.test(key)
            ) {
              key = 'соль и специи';
              rawName = 'Йодированная соль и специи (проверить дома)';
            }

            if (!byKey[key]) {
              byKey[key] = {
                key: key,
                name: rawName,
                aisle: aisle,
                count: 0,
                units: {},
                toTaste: false
              };
            }
            byKey[key].count += 1;

            if (isToTaste) {
              byKey[key].toTaste = true;
            } else {
              byKey[key].units[unit] = (byKey[key].units[unit] || 0) + amount * dayMultiplier * listMult;
            }
          });
        });
      });
    }

    var groupsMap = {};
    var aislesMeta = PPApp.AISLES || {};

    Object.keys(byKey).forEach(function (key) {
      var entry = byKey[key];
      var parts = Object.keys(entry.units).map(function (unit) {
        return smartRounding
          ? formatShopAmount(entry.units[unit], unit, entry.name)
          : (formatNumber(entry.units[unit]) + ' ' + unit);
      });
      var amountText = parts.length > 0 ? parts.join(' + ') : 'по вкусу';

      if (!groupsMap[entry.aisle]) {
        var meta = aislesMeta[entry.aisle] || { id: entry.aisle, label: 'Другое', emoji: '🛒', order: 99 };
        groupsMap[entry.aisle] = {
          aisle: entry.aisle,
          label: meta.label,
          emoji: meta.emoji,
          order: meta.order || 99,
          items: []
        };
      }

      groupsMap[entry.aisle].items.push({
        id: 'ing:' + entry.key,
        itemKey: entry.key,
        name: entry.name,
        amountText: amountText,
        rawUnits: Object.assign({}, entry.units),
        aisle: entry.aisle,
        isManual: false
      });
    });

    if (Array.isArray(manualItems) && manualItems.length > 0) {
      var customMeta = aislesMeta.custom || { id: 'custom', label: 'Свои покупки', emoji: '📝', order: 7 };
      if (!groupsMap.custom) {
        groupsMap.custom = {
          aisle: 'custom',
          label: customMeta.label,
          emoji: customMeta.emoji,
          order: customMeta.order,
          items: []
        };
      }
      manualItems.forEach(function (item) {
        if (!item || !item.name) return;
        groupsMap.custom.items.push({
          id: 'manual:' + item.id,
          manualId: item.id,
          name: item.name,
          amountText: item.amountText || '1 шт',
          aisle: 'custom',
          isManual: true
        });
      });
    }

    var groups = Object.keys(groupsMap).map(function (aisleKey) {
      var grp = groupsMap[aisleKey];
      grp.items.sort(function (a, b) {
        return a.name.localeCompare(b.name, 'ru');
      });
      return grp;
    });

    groups.sort(function (a, b) {
      return a.order - b.order;
    });

    return groups;
  }

  function formatDaysPhrase(n) {
    if (n === 1) return '1 день';
    if (n >= 2 && n <= 4) return n + ' дня';
    return n + ' дней';
  }

  function formatPlanAsText(plan, recipeMap, peopleOrCount, prefs, cafeEntry) {
    if (!plan || !Array.isArray(plan.days)) return '';
    var p = normalizePrefs(Object.assign({}, prefs || {}, {
      balanceGoal: (prefs && prefs.balanceGoal) || plan.balanceGoal || 'balance'
    }));
    var goal = getGoalProfile(p.balanceGoal);
    var peopleList = Array.isArray(peopleOrCount) && peopleOrCount.length > 0 ? peopleOrCount : p.people;
    var prepDays = Math.max(1, Math.round(Number(plan.prepDays || 1)));
    var daysMeta = PPApp.DAYS || [];
    var slotLabels = {
      breakfast: 'Завтрак',
      lunch: 'Обед',
      dinner: 'Ужин',
      salad: 'Салат к ужину',
      fruit: 'Фрукты',
      dessert: 'ПП-десерт'
    };

    var peopleSummary = peopleList.map(function (per) {
      var n = calculatePersonNorm(per, p.balanceGoal);
      return per.name + ' (' + per.heightCm + ' см, ' + per.weightKg + ' кг → ' + n.targetCalories + ' ккал)';
    }).join(' + ');

    var header = '🥗 Сбалансированное меню на неделю — ' + goal.short + '\n👥 ' + peopleSummary;
    if (p.sameLunchDinner) {
      header += '\n🍲 Обед и ужин — одно блюдо';
    }
    if (prepDays > 1) {
      header += '\n🍳 Готовка на ' + formatDaysPhrase(prepDays) + ' вперед';
    }

    var lines = [header, ''];

    plan.days.forEach(function (day, idx) {
      var dayLabel = (daysMeta[idx] && daysMeta[idx].label) || ('День ' + (idx + 1));
      var combined = computeDayCombinedInfo(day, recipeMap, p);
      var perSummary = combined.people.map(function (entry) {
        return entry.person.name + ': ' + entry.balance.calories + ' ккал (' + formatNumber(entry.scale) + '×)';
      }).join(' · ');

      lines.push(
        '📅 ' + dayLabel + ' — Готовим ' + formatNumber(combined.totalScale) + '× [' + perSummary + '] · Баланс ' + combined.avgScore + '%'
      );
      var sameLD = !!(day.meals && day.meals.lunch && day.meals.lunch === day.meals.dinner);
      var cafeText = cafeEntry
        ? ' [🍽️ заменено на кафе: ' + (cafeEntry.dishes ? (cafeEntry.cuisineLabel + ' — ' + cafeEntry.dishes) : cafeEntry.cuisineLabel) + ']'
        : '';
      Object.keys(day.meals).forEach(function (slot) {
        if (sameLD && slot === 'dinner') return;
        var r = recipeMap[day.meals[slot]];
        if (!r) return;
        if (sameLD && slot === 'lunch') {
          var isCafeLD = !!(cafeEntry && cafeEntry.dayIdx === idx && cafeEntry.slot === 'lunch_dinner');
          var batchLD = getSlotBatchInfo(plan, idx, 'lunch_dinner');
          var suffixLD = '';
          if (isCafeLD) {
            suffixLD = cafeText;
          } else if (batchLD.isBatch) {
            suffixLD = batchLD.isCookDay
              ? ' [готовим на ' + formatDaysPhrase(batchLD.span) + ' (обед+ужин) — ' + formatNumber(batchLD.span * 2 * combined.totalScale) + ' порц.]'
              : ' [готово с ' + batchLD.cookDayShort + ']';
          } else {
            suffixLD = ' [готовим на 2 приема — ' + formatNumber(2 * combined.totalScale) + ' порц.]';
          }
          lines.push('  • Обед и ужин: ' + r.title + suffixLD);
          return;
        }
        var isCafeSlot = !!(cafeEntry && cafeEntry.dayIdx === idx && cafeEntry.slot === slot);
        var batch = getSlotBatchInfo(plan, idx, slot);
        var suffix = '';
        if (isCafeSlot) {
          suffix = cafeText;
        } else if (slot === 'salad' && prepDays > 1) {
          suffix = ' [свежий каждый день]';
        } else if (batch.isBatch) {
          suffix = batch.isCookDay
            ? ' [готовим на ' + formatDaysPhrase(batch.span) + ' — ' + formatNumber(batch.span * combined.totalScale) + ' порц.]'
            : ' [готово с ' + batch.cookDayShort + ']';
        }
        lines.push('  • ' + (slotLabels[slot] || slot) + ': ' + r.title + suffix);
      });
      lines.push('');
    });

    return lines.join('\n').trim();
  }

  function formatShoppingListAsText(groups, checkedMap, peopleOrCount, prefs, scopeLabel) {
    var p = normalizePrefs(prefs);
    var peopleList = Array.isArray(peopleOrCount) && peopleOrCount.length > 0 ? peopleOrCount : null;
    var checked = checkedMap || {};
    var scope = scopeLabel || 'на неделю';
    var title = peopleList
      ? '🛒 Список покупок ' + scope + ' (' + peopleList.map(function (per) {
          return per.name + ' ' + calculatePersonNorm(per, p.balanceGoal).targetCalories + ' ккал';
        }).join(' + ') + ')'
      : '🛒 Список покупок ' + scope;
    var lines = [title, ''];
    var pendingCount = 0;
    (groups || []).forEach(function (grp) {
      var pendingItems = grp.items.filter(function (item) {
        return !checked[item.id];
      });
      if (pendingItems.length === 0) return;
      pendingCount += pendingItems.length;
      lines.push(grp.emoji + ' ' + grp.label + ':');
      pendingItems.forEach(function (item) {
        lines.push('  ☐ ' + item.name + ' — ' + item.amountText);
      });
      lines.push('');
    });
    if (pendingCount === 0) return '';
    return lines.join('\n').trim();
  }

  // ==================== PARTNER 1-LINK SYNC ====================
  function utf8ToBase64Url(str) {
    var b64;
    if (typeof TextEncoder !== 'undefined' && typeof btoa !== 'undefined') {
      var bytes = new TextEncoder().encode(str);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      b64 = btoa(bin);
    } else if (typeof Buffer !== 'undefined') {
      b64 = Buffer.from(str, 'utf8').toString('base64');
    } else {
      b64 = btoa(unescape(encodeURIComponent(str)));
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToUtf8(b64Url) {
    var b64 = String(b64Url || '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    if (typeof TextDecoder !== 'undefined' && typeof atob !== 'undefined') {
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(b64, 'base64').toString('utf8');
    }
    return decodeURIComponent(escape(atob(b64)));
  }

  function encodeSyncPayload(plan, prefs, lockedMeals, cafeHistory) {
    if (!plan || !Array.isArray(plan.days) || plan.days.length !== 7) return '';
    var p = normalizePrefs(prefs);
    var locks = [];
    if (lockedMeals && typeof lockedMeals === 'object') {
      Object.keys(lockedMeals).forEach(function (k) {
        if (lockedMeals[k]) locks.push(k);
      });
    }
    var payload = {
      v: 1,
      g: p.balanceGoal,
      pd: p.prepDays,
      pa: p.prepAllMeals ? 1 : 0,
      sld: p.sameLunchDinner ? 1 : 0,
      sal: p.includeDinnerSalad ? 1 : 0,
      fr: p.includeFruits ? 1 : 0,
      veg: p.vegetarian ? 1 : 0,
      df: p.dairyFree ? 1 : 0,
      q: p.quickOnly ? 1 : 0,
      s: p.season || 'auto',
      ex: p.excludedIngredients || [],
      ppl: p.people.map(function (per) {
        return [per.name, per.gender === 'female' ? 'f' : 'm', per.heightCm, per.weightKg, per.age, per.activity];
      }),
      d: plan.days.map(function (day) {
        var m = day.meals || {};
        var row = [m.breakfast || '', m.lunch || '', m.dinner || ''];
        if (m.dessert) {
          row.push(m.fruit || '', m.salad || '', m.dessert);
        } else if (m.salad) {
          row.push(m.fruit || '', m.salad);
        } else if (m.fruit) {
          row.push(m.fruit);
        }
        return row;
      }),
      l: locks
    };
    if (Array.isArray(p.dislikedRecipes) && p.dislikedRecipes.length > 0) {
      payload.dl = p.dislikedRecipes;
    }
    var cfNorm = normalizeCafeHistory(cafeHistory || []).slice(0, 3);
    if (cfNorm.length > 0) {
      payload.cf = cfNorm.map(function (e) {
        return [e.month, e.dayIdx, e.slot, e.cuisineId, e.dishes || ''];
      });
    }
    return utf8ToBase64Url(JSON.stringify(payload));
  }

  function decodeSyncPayload(encoded) {
    try {
      if (!encoded || typeof encoded !== 'string') return null;
      var clean = encoded.replace(/^#?sync=/, '').trim();
      if (!clean) return null;
      var raw = JSON.parse(base64UrlToUtf8(clean));
      if (!raw || !Array.isArray(raw.d) || raw.d.length !== 7 || !Array.isArray(raw.ppl) || raw.ppl.length === 0) {
        return null;
      }

      var people = raw.ppl.map(function (arr, idx) {
        return normalizePerson({
          id: idx === 0 ? 'p_man' : idx === 1 ? 'p_woman' : 'person_' + idx,
          name: arr[0],
          gender: arr[1] === 'f' ? 'female' : 'male',
          heightCm: arr[2],
          weightKg: arr[3],
          age: arr[4],
          activity: arr[5]
        }, idx);
      });

      var prefs = normalizePrefs({
        balanceGoal: raw.g || 'balance',
        prepDays: raw.pd || 1,
        prepAllMeals: !!raw.pa,
        sameLunchDinner: raw.sld !== undefined
          ? !!raw.sld
          : raw.d.every(function (row) { return row[1] && row[1] === row[2]; }),
        includeDinnerSalad: raw.sal !== undefined
          ? !!raw.sal
          : raw.d.some(function (row) { return !!row[4]; }),
        includeFruits: raw.fr !== 0,
        vegetarian: !!raw.veg,
        dairyFree: !!raw.df,
        quickOnly: !!raw.q,
        season: raw.s || 'auto',
        excludedIngredients: Array.isArray(raw.ex) ? raw.ex : [],
        dislikedRecipes: Array.isArray(raw.dl) ? raw.dl : [],
        people: people
      });

      var cafeHistory = [];
      if (Array.isArray(raw.cf)) {
        cafeHistory = normalizeCafeHistory(raw.cf.map(function (arr) {
          if (!Array.isArray(arr) || !arr[0]) return null;
          return {
            month: arr[0],
            dayIdx: arr[1],
            slot: arr[2],
            cuisineId: arr[3],
            dishes: arr[4] || ''
          };
        }));
      }

      var daysDef = PPApp.DAYS || [
        { id: 'mon' }, { id: 'tue' }, { id: 'wed' }, { id: 'thu' }, { id: 'fri' }, { id: 'sat' }, { id: 'sun' }
      ];
      var days = raw.d.map(function (row, idx) {
        var meals = {
          breakfast: row[0] || null,
          lunch: row[1] || null,
          dinner: row[2] || null
        };
        if (prefs.includeDinnerSalad && row[4]) {
          meals.salad = row[4];
        }
        if (prefs.includeFruits && row[3]) {
          meals.fruit = row[3];
        }
        if (row[5]) {
          meals.dessert = row[5];
        }
        return {
          dayId: (daysDef[idx] && daysDef[idx].id) || ('d' + idx),
          meals: meals
        };
      });

      var lockedMeals = {};
      if (Array.isArray(raw.l)) {
        raw.l.forEach(function (k) {
          if (typeof k === 'string' && /^\d+:[a-z0-9]+$/i.test(k)) {
            lockedMeals[k] = true;
          }
        });
      }

      return {
        prefs: prefs,
        plan: {
          generatedAt: new Date().toISOString(),
          balanceGoal: prefs.balanceGoal,
          targetCalories: prefs.targetCalories,
          peopleCount: prefs.people.length,
          prepDays: prefs.prepDays,
          prepAllMeals: prefs.prepAllMeals,
          sameLunchDinner: prefs.sameLunchDinner,
          includeFruits: prefs.includeFruits,
          relaxedCategories: [],
          days: days
        },
        lockedMeals: lockedMeals,
        cafeHistory: cafeHistory
      };
    } catch (e) {
      return null;
    }
  }

  var CAFE_CUISINES = [
    { id: 'uzbek', label: 'Узбекская кухня', emoji: '🍚', examples: 'плов с салатом ачичук, шурпа, манты', tip: 'К плову берите свежий салат ачичук без масла — он отлично сбалансирует порцию.' },
    { id: 'vietnamese', label: 'Вьетнамская кухня', emoji: '🍜', examples: 'суп Фо Бо, свежие спринг-роллы, бун ча', tip: 'Фо Бо и свежие спринг-роллы с зеленью и лаймом — один из самых легких вариантов кафе.' },
    { id: 'tatar', label: 'Татарская кухня', emoji: '🥟', examples: 'бешбармак, конина/казы, пилмэн в бульоне', tip: 'Добавьте на стол свежие овощи и зелень и снимите лишний жир с бульона.' },
    { id: 'georgian', label: 'Грузинская / Кавказская кухня', emoji: '🍢', examples: 'шашлык из телятины/птицы, ребра на гриле, зелень', tip: 'Выбирайте мясо или птицу на гриле и большую тарелку свежей зелени с овощами.' },
    { id: 'russian', label: 'Домашняя / Русская кухня', emoji: '🥘', examples: 'домашние пельмени, ребра телятины, утка с овощами', tip: 'Подавайте с легкой заправкой и свежим овощным салатом.' },
    { id: 'asian', label: 'Паназиатская / Японская кухня', emoji: '🍣', examples: 'мисо-суп, поке с рыбой, роллы с лососем/тунцом', tip: 'Соевый соус используйте умеренно, чтобы не перебирать по соли.' }
  ];

  var RU_MONTH_NAMES = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];

  function getMonthKey(dateObj) {
    var d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
    var m = d.getMonth() + 1;
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : String(m));
  }

  function getMonthLabelRu(monthKey) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
    if (!m) return String(monthKey || '');
    var year = Number(m[1]);
    var idx = Number(m[2]) - 1;
    if (idx < 0 || idx > 11) return String(monthKey || '');
    return RU_MONTH_NAMES[idx] + ' ' + year;
  }

  function getCafeCuisineById(id) {
    for (var i = 0; i < CAFE_CUISINES.length; i++) {
      if (CAFE_CUISINES[i].id === id) return CAFE_CUISINES[i];
    }
    return { id: 'other', label: 'Другая кухня / кафе', emoji: '🍽️', examples: '', tip: 'Добавьте свежие овощи или зелень к основному блюду.' };
  }

  function detectCuisineIdFromText(text) {
    var s = String(text || '').toLowerCase().replace(/ё/g, 'е');
    if (!s) return null;
    var rules = [
      { id: 'uzbek', words: ['узбек', 'плов', 'мант', 'лагман', 'шурп', 'самс', 'ачичук'] },
      { id: 'vietnamese', words: ['вьетнам', 'фо бо', 'фобо', 'спринг', 'бун ча', 'том ям', 'нэм'] },
      { id: 'tatar', words: ['татар', 'бешбармак', 'бешпармак', 'казы', 'конин', 'пилмэн', 'эчпочмак', 'кыстыбый', 'токмач'] },
      { id: 'georgian', words: ['грузин', 'кавказ', 'хинкал', 'хачапур', 'шашлык', 'люля', 'чахохбил'] },
      { id: 'russian', words: ['русск', 'пельмен', 'ребр', 'утк', 'блин', 'вареник'] },
      { id: 'asian', words: ['япон', 'азиат', 'паназиат', 'суши', 'ролл', 'поке', 'рамен', 'удон', 'вок', 'мисо'] }
    ];
    for (var i = 0; i < rules.length; i++) {
      var list = rules[i].words;
      for (var j = 0; j < list.length; j++) {
        if (s.indexOf(list[j]) !== -1) return rules[i].id;
      }
    }
    return null;
  }

  function normalizeCafeHistory(history) {
    if (!Array.isArray(history)) return [];
    var byMonth = {};
    history.forEach(function (raw) {
      if (!raw || typeof raw !== 'object') return;
      var month = String(raw.month || '').trim();
      if (!/^\d{4}-\d{2}$/.test(month)) return;
      var cuisineId = String(raw.cuisineId || '').trim();
      var dishes = String(raw.dishes || '').trim();
      if (!cuisineId || cuisineId === 'auto') {
        cuisineId = detectCuisineIdFromText(dishes) || 'other';
      }
      var cObj = getCafeCuisineById(cuisineId);
      var dayIdx = Math.round(Number(raw.dayIdx));
      if (isNaN(dayIdx) || dayIdx < 0 || dayIdx > 6) dayIdx = 5;
      var slot = String(raw.slot || 'lunch_dinner').trim() || 'lunch_dinner';
      var dateStr = String(raw.date || '').trim();
      var entry = {
        id: String(raw.id || ('cafe_' + month)),
        month: month,
        date: dateStr,
        dayIdx: dayIdx,
        slot: slot,
        cuisineId: cObj.id,
        cuisineLabel: cObj.label,
        dishes: dishes
      };
      var prev = byMonth[month];
      if (!prev || (entry.date && (!prev.date || entry.date >= prev.date))) {
        byMonth[month] = entry;
      }
    });
    return Object.keys(byMonth)
      .sort(function (a, b) { return b.localeCompare(a); })
      .map(function (m) { return byMonth[m]; });
  }

  function upsertMonthlyCafeEntry(history, entry) {
    var src = normalizeCafeHistory(history);
    var e = entry || {};
    var now = new Date();
    var month = /^\d{4}-\d{2}$/.test(String(e.month || '')) ? String(e.month) : getMonthKey(now);
    var mm = now.getMonth() + 1;
    var dd = now.getDate();
    var todayStr = now.getFullYear() + '-' + (mm < 10 ? '0' + mm : mm) + '-' + (dd < 10 ? '0' + dd : dd);
    var dateStr = String(e.date || todayStr).trim();
    var dayIdx = Math.round(Number(e.dayIdx));
    if (isNaN(dayIdx) || dayIdx < 0 || dayIdx > 6) dayIdx = 5;
    var slot = String(e.slot || 'lunch_dinner').trim() || 'lunch_dinner';
    var dishes = String(e.dishes || '').trim();
    var rawCuisine = String(e.cuisineId || '').trim();
    var cuisineId = (!rawCuisine || rawCuisine === 'auto')
      ? (detectCuisineIdFromText(dishes) || 'other')
      : rawCuisine;
    var cObj = getCafeCuisineById(cuisineId);
    var nextEntry = {
      id: String(e.id || ('cafe_' + month)),
      month: month,
      date: dateStr,
      dayIdx: dayIdx,
      slot: slot,
      cuisineId: cObj.id,
      cuisineLabel: cObj.label,
      dishes: dishes
    };
    var filtered = src.filter(function (item) { return item.month !== month; });
    filtered.push(nextEntry);
    return normalizeCafeHistory(filtered);
  }

  function removeMonthlyCafeEntry(history, monthKey) {
    var target = String(monthKey || '').trim();
    return normalizeCafeHistory(history).filter(function (item) {
      return item.month !== target;
    });
  }

  function getMonthlyCafeRecommendation(history, currentDate) {
    var norm = normalizeCafeHistory(history);
    var monthKey = getMonthKey(currentDate);
    var currentEntry = null;
    var pastEntries = [];
    norm.forEach(function (item) {
      if (item.month === monthKey) {
        currentEntry = item;
      } else if (item.month < monthKey) {
        pastEntries.push(item);
      }
    });
    var lastEntry = pastEntries.length > 0 ? pastEntries[0] : null;
    var lastVisitedMonth = {};
    pastEntries.forEach(function (item) {
      if (!lastVisitedMonth[item.cuisineId] || item.month > lastVisitedMonth[item.cuisineId]) {
        lastVisitedMonth[item.cuisineId] = item.month;
      }
    });

    var candidates = CAFE_CUISINES.filter(function (c) {
      return !lastEntry || c.id !== lastEntry.cuisineId;
    });
    if (candidates.length === 0) candidates = CAFE_CUISINES.slice();

    var unvisited = candidates.filter(function (c) {
      return !lastVisitedMonth[c.id];
    });

    var recommendedCuisine;
    if (unvisited.length > 0) {
      var parts = monthKey.split('-');
      var monthIndex = Number(parts[0]) * 12 + (Number(parts[1]) - 1);
      recommendedCuisine = unvisited[Math.abs(monthIndex) % unvisited.length];
    } else {
      recommendedCuisine = candidates.slice().sort(function (a, b) {
        return lastVisitedMonth[a.id].localeCompare(lastVisitedMonth[b.id]);
      })[0];
    }

    var reasonText;
    if (lastEntry) {
      reasonText = 'В прошлый раз (' + getMonthLabelRu(lastEntry.month) + ') вы ели: ' +
        (lastEntry.dishes ? (lastEntry.dishes + ' (' + lastEntry.cuisineLabel + ')') : lastEntry.cuisineLabel) +
        ' — в этом месяце предлагаем другое направление.';
    } else {
      reasonText = 'Раз в месяц по принципу 90/10 можно заменить домашнее блюдо на любимую кухню в кафе — отметьте галочкой, если сходите, и мы учтем это в следующем месяце.';
    }

    return {
      monthKey: monthKey,
      monthLabel: getMonthLabelRu(monthKey),
      targetDayIdx: currentEntry ? currentEntry.dayIdx : 5,
      isCompletedThisMonth: !!currentEntry,
      currentEntry: currentEntry,
      recommendedCuisine: recommendedCuisine,
      lastEntry: lastEntry,
      recentHistory: pastEntries.slice(0, 6),
      allHistory: norm,
      reasonText: reasonText
    };
  }

  function buildCookAndThawSchedule(plan, recipeMap) {
    var cookItems = [];
    var thawNotes = [];
    if (!plan || !Array.isArray(plan.days)) {
      return { cookItems: cookItems, thawNotes: thawNotes };
    }
    var daysMeta = PPApp.DAYS || [
      { short: 'Пн' }, { short: 'Вт' }, { short: 'Ср' },
      { short: 'Чт' }, { short: 'Пт' }, { short: 'Сб' }, { short: 'Вс' }
    ];
    for (var d = 0; d < plan.days.length; d++) {
      var day = plan.days[d];
      if (!day || !day.meals) continue;
      var sameLD = !!(day.meals.lunch && day.meals.lunch === day.meals.dinner);
      var slotsToCheck = sameLD ? ['lunch_dinner'] : ['lunch', 'dinner'];
      slotsToCheck.forEach(function (slot) {
        var batch = getSlotBatchInfo(plan, d, slot);
        if (!batch.isCookDay) return;
        var rId = slot === 'lunch_dinner' ? day.meals.lunch : day.meals[slot];
        var r = recipeMap && recipeMap[rId];
        if (!r) return;
        var thawItemName = '';
        if (r.proteinType === 'meat' || r.proteinType === 'poultry' || r.proteinType === 'fish') {
          var ings = Array.isArray(r.ingredients) ? r.ingredients : [];
          for (var i = 0; i < ings.length; i++) {
            var ing = ings[i];
            if (!ing || ing.aisle !== 'meat' || !ing.name) continue;
            var low = ing.name.toLowerCase();
            if (low.indexOf('собственном соку') !== -1 || low.indexOf('консерв') !== -1) continue;
            thawItemName = ing.name;
            break;
          }
        }
        var thawDayIdx = (d + 6) % 7;
        var thawDayShort = (daysMeta[thawDayIdx] && daysMeta[thawDayIdx].short) || '';
        var dayShort = (daysMeta[d] && daysMeta[d].short) || '';
        cookItems.push({
          dayIdx: d,
          dayShort: dayShort,
          rangeLabel: batch.rangeLabel,
          span: batch.span,
          isBatch: batch.isBatch,
          slot: slot,
          title: r.title,
          emoji: r.emoji || '🍳',
          thawItem: thawItemName,
          thawDayShort: thawDayShort
        });
        if (thawItemName) {
          thawNotes.push({
            thawDayShort: thawDayShort,
            forDayShort: dayShort,
            itemName: thawItemName,
            dishTitle: r.title
          });
        }
      });
    }
    return { cookItems: cookItems, thawNotes: thawNotes };
  }

  var MONTHLY_TREAT_PRESETS = [
    { id: 'treat_echpochmak', label: 'Эчпочмаки', emoji: '🥟', level: 'monthly', isRedMeat: true, matchIds: [] },
    { id: 'treat_belesh', label: 'Бэлэш', emoji: '🥧', level: 'monthly', isRedMeat: true, matchIds: [] },
    { id: 'treat_pea_smoked', label: 'Гороховый суп с копченостями', emoji: '🍲', level: 'monthly', isRedMeat: true, matchIds: ['l11', 'l19'] },
    { id: 'treat_sprats', label: 'Шпроты (бутерброды)', emoji: '🐟', level: 'monthly', isRedMeat: false, matchIds: [] },
    { id: 'treat_olivier', label: 'Салат Оливье', emoji: '🥗', level: 'semi_monthly', isRedMeat: false, matchIds: ['d25'] },
    { id: 'treat_crab', label: 'Крабовый салат', emoji: '🦀', level: 'semi_monthly', isRedMeat: false, matchIds: [] },
    { id: 'treat_camembert', label: 'Сыр Камамбер', emoji: '🧀', level: 'semi_monthly', isRedMeat: false, matchIds: [] },
    { id: 'treat_roti', label: 'Лепешка роти', emoji: '🫓', level: 'semi_monthly', isRedMeat: false, matchIds: [] },
    { id: 'treat_lasagna', label: 'Лазанья', emoji: '🍝', level: 'semi_monthly', isRedMeat: false, matchIds: ['d24'] },
    { id: 'treat_pancakes', label: 'Блины', emoji: '🥞', level: 'regular', isRedMeat: false, matchIds: ['b30'] },
    { id: 'treat_kharcho', label: 'Харчо', emoji: '🍲', level: 'regular', isRedMeat: true, matchIds: ['l27'] },
    { id: 'treat_lagman', label: 'Лагман', emoji: '🍜', level: 'regular', isRedMeat: true, matchIds: ['l28'] },
    { id: 'treat_potato_soup', label: 'Картофельный суп', emoji: '🍲', level: 'regular', isRedMeat: false, matchIds: ['l26'] },
    { id: 'treat_baked_potato', label: 'Запеченная картошка', emoji: '🥔', level: 'regular', isRedMeat: false, matchIds: ['d23'] }
  ];

  function formatDateYmd(dateObj) {
    var d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
    var mm = d.getMonth() + 1;
    var dd = d.getDate();
    return d.getFullYear() + '-' + (mm < 10 ? '0' + mm : mm) + '-' + (dd < 10 ? '0' + dd : dd);
  }

  function getCurrentWeekStartYmd(dateObj) {
    var d = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? new Date(dateObj.getTime()) : new Date();
    var offsetToMonday = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - offsetToMonday);
    return formatDateYmd(d);
  }

  function shiftMonthKey(monthKey, deltaMonths) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ''));
    if (!m) return monthKey;
    var d = new Date(Number(m[1]), Number(m[2]) - 1 + deltaMonths, 1);
    return getMonthKey(d);
  }

  function normalizeMealHistory(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var recentWeeks = Array.isArray(src.recentWeeks)
      ? src.recentWeeks
          .filter(function (w) { return w && Array.isArray(w.recipeIds) && w.recipeIds.length > 0; })
          .map(function (w) {
            var seen = {};
            var ids = w.recipeIds
              .map(function (x) { return String(x || '').trim(); })
              .filter(function (x) { if (!x || seen[x]) return false; seen[x] = true; return true; });
            return { savedAt: String(w.savedAt || ''), recipeIds: ids };
          })
          .slice(0, 3)
      : [];
    var offPlanLogs = Array.isArray(src.offPlanLogs)
      ? src.offPlanLogs
          .filter(function (e) { return e && typeof e === 'object' && e.title; })
          .map(function (e) {
            var lvl = e.level === 'monthly' || e.level === 'semi_monthly' ? e.level : 'regular';
            return {
              id: String(e.id || ('off_' + (e.month || '') + '_' + (e.dayIdx || 0) + '_' + (e.slot || 'extra'))),
              month: /^\d{4}-\d{2}$/.test(String(e.month || '')) ? String(e.month) : getMonthKey(),
              date: String(e.date || formatDateYmd()),
              dayIdx: Math.max(0, Math.min(6, Math.round(Number(e.dayIdx) || 0))),
              slot: String(e.slot || 'extra'),
              title: String(e.title).trim(),
              presetId: String(e.presetId || ''),
              emoji: String(e.emoji || '🍳'),
              level: lvl,
              isHeavy: lvl !== 'regular',
              isRedMeat: !!e.isRedMeat,
              matchedRecipeIds: Array.isArray(e.matchedRecipeIds) ? e.matchedRecipeIds.slice() : []
            };
          })
          .slice(0, 40)
      : [];
    return { recentWeeks: recentWeeks, offPlanLogs: offPlanLogs };
  }

  function classifyOffPlanDish(title, presetId) {
    if (presetId) {
      for (var i = 0; i < MONTHLY_TREAT_PRESETS.length; i++) {
        var pr = MONTHLY_TREAT_PRESETS[i];
        if (pr.id === presetId) {
          return {
            presetId: pr.id,
            emoji: pr.emoji,
            level: pr.level,
            isHeavy: pr.level !== 'regular',
            isRedMeat: !!pr.isRedMeat,
            matchedRecipeIds: pr.matchIds.slice()
          };
        }
      }
    }
    var s = String(title || '').toLowerCase().replace(/ё/g, 'е');
    var rules = [
      { re: /эчпочмак/, id: 'treat_echpochmak' },
      { re: /бэлэш|беляш|балеш/, id: 'treat_belesh' },
      { re: /копчен|горохов.*суп/, id: 'treat_pea_smoked' },
      { re: /шпрот/, id: 'treat_sprats' },
      { re: /оливье/, id: 'treat_olivier' },
      { re: /крабов/, id: 'treat_crab' },
      { re: /камамбер|бри\b/, id: 'treat_camembert' },
      { re: /роти/, id: 'treat_roti' },
      { re: /лазань/, id: 'treat_lasagna' },
      { re: /блин/, id: 'treat_pancakes' },
      { re: /харчо/, id: 'treat_kharcho' },
      { re: /лагман/, id: 'treat_lagman' },
      { re: /картофельн.*суп/, id: 'treat_potato_soup' },
      { re: /запечен.*картош|картошк/, id: 'treat_baked_potato' }
    ];
    for (var r = 0; r < rules.length; r++) {
      if (rules[r].re.test(s)) {
        return classifyOffPlanDish(title, rules[r].id);
      }
    }
    if (/пицц|бургер|шаурм|торт|бешбармак|бешпармак|казы|чебурек|хот-дог/.test(s)) {
      return { presetId: '', emoji: '🎉', level: 'monthly', isHeavy: true, isRedMeat: /бешбармак|бешпармак|казы|бургер/.test(s), matchedRecipeIds: [] };
    }
    return { presetId: '', emoji: '🍳', level: 'regular', isHeavy: false, isRedMeat: false, matchedRecipeIds: [] };
  }

  function recordPlanToHistory(history, plan, dateObj) {
    var norm = normalizeMealHistory(history);
    if (!plan || !Array.isArray(plan.days)) return norm;
    var seen = {};
    var ids = [];
    plan.days.forEach(function (d) {
      var m = (d && d.meals) || {};
      ['breakfast', 'lunch', 'dinner'].forEach(function (sl) {
        var rid = m[sl];
        if (rid && !seen[rid]) {
          seen[rid] = true;
          ids.push(rid);
        }
      });
    });
    if (ids.length === 0) return norm;
    var sortedNew = ids.slice().sort().join(',');
    var firstOld = norm.recentWeeks[0] ? norm.recentWeeks[0].recipeIds.slice().sort().join(',') : '';
    if (sortedNew === firstOld) return norm;
    var nextWeeks = [{ savedAt: formatDateYmd(dateObj), recipeIds: ids }].concat(norm.recentWeeks).slice(0, 3);
    return { recentWeeks: nextWeeks, offPlanLogs: norm.offPlanLogs };
  }

  function addOffPlanLog(history, entry, dateObj) {
    var norm = normalizeMealHistory(history);
    var e = entry || {};
    var title = String(e.title || '').trim();
    if (!title) return norm;
    var now = dateObj instanceof Date && !isNaN(dateObj.getTime()) ? dateObj : new Date();
    var month = /^\d{4}-\d{2}$/.test(String(e.month || '')) ? String(e.month) : getMonthKey(now);
    var dateStr = String(e.date || formatDateYmd(now)).trim();
    var dayIdx = Math.max(0, Math.min(6, Math.round(Number(e.dayIdx) || 0)));
    var slot = String(e.slot || 'lunch_dinner');
    var cls = classifyOffPlanDish(title, e.presetId);
    var newEntry = {
      id: 'off_' + month + '_' + dayIdx + '_' + slot + '_' + Date.now(),
      month: month,
      date: dateStr,
      dayIdx: dayIdx,
      slot: slot,
      title: title,
      presetId: cls.presetId,
      emoji: cls.emoji,
      level: cls.level,
      isHeavy: cls.isHeavy,
      isRedMeat: cls.isRedMeat,
      matchedRecipeIds: cls.matchedRecipeIds
    };
    var filtered = norm.offPlanLogs.filter(function (item) {
      return !(item.date === dateStr && item.dayIdx === dayIdx && item.slot === slot);
    });
    return { recentWeeks: norm.recentWeeks, offPlanLogs: [newEntry].concat(filtered).slice(0, 40) };
  }

  function removeOffPlanLog(history, logId) {
    var norm = normalizeMealHistory(history);
    return {
      recentWeeks: norm.recentWeeks,
      offPlanLogs: norm.offPlanLogs.filter(function (e) { return e.id !== logId; })
    };
  }

  function getMonthlyBalanceStatus(history, currentDate) {
    var norm = normalizeMealHistory(history);
    var now = currentDate instanceof Date && !isNaN(currentDate.getTime()) ? currentDate : new Date();
    var monthKey = getMonthKey(now);
    var prevMonthKey = shiftMonthKey(monthKey, -1);
    var recentRecipeWeights = {};
    var weekWeights = [3, 2, 1];
    norm.recentWeeks.forEach(function (w, idx) {
      var wt = weekWeights[idx] || 1;
      w.recipeIds.forEach(function (rid) {
        if (!recentRecipeWeights[rid] || wt > recentRecipeWeights[rid]) {
          recentRecipeWeights[rid] = wt;
        }
      });
    });
    var monthLogs = [];
    var heavyLogs = [];
    var recentRedMeatOffPlan = false;
    var sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
    var cutoffStr = formatDateYmd(sevenDaysAgo);
    norm.offPlanLogs.forEach(function (item) {
      if (item.month === monthKey || item.month === prevMonthKey) {
        (item.matchedRecipeIds || []).forEach(function (rid) {
          recentRecipeWeights[rid] = Math.max(recentRecipeWeights[rid] || 0, 3);
        });
      }
      if (item.month === monthKey) {
        monthLogs.push(item);
        if (item.isHeavy) heavyLogs.push(item);
        if (item.isRedMeat && item.date >= cutoffStr) recentRedMeatOffPlan = true;
      }
    });
    var heavyCount = heavyLogs.length;
    var monthlyLimit = 4;
    var needsLighterBalance = heavyCount >= 2;
    var summaryText = heavyCount === 0
      ? 'В ' + getMonthLabelRu(monthKey) + ' плотных блюд вне плана еще не было (ориентир: до ' + monthlyLimit + ' в месяц).'
      : needsLighterBalance
        ? 'В ' + getMonthLabelRu(monthKey) + ' отмечено плотных блюд: ' + heavyCount + '/' + monthlyLimit + ' — при следующей генерации добавим больше рыбы, супов и овощей.'
        : 'В ' + getMonthLabelRu(monthKey) + ' отмечено плотных блюд: ' + heavyCount + '/' + monthlyLimit + ' — отличный баланс на месяц!';
    return {
      monthKey: monthKey,
      monthLabel: getMonthLabelRu(monthKey),
      weeksTracked: norm.recentWeeks.length,
      monthLogs: monthLogs,
      heavyLogs: heavyLogs,
      heavyCount: heavyCount,
      monthlyLimit: monthlyLimit,
      needsLighterBalance: needsLighterBalance,
      recentRedMeatOffPlan: recentRedMeatOffPlan,
      recentRecipeWeights: recentRecipeWeights,
      summaryText: summaryText
    };
  }

  var Planner = {
    ACTIVITY_LEVELS: ACTIVITY_LEVELS,
    DEFAULT_PEOPLE: DEFAULT_PEOPLE,
    DEFAULT_PREFS: DEFAULT_PREFS,
    SEASONS: SEASONS,
    CAFE_CUISINES: CAFE_CUISINES,
    MONTHLY_TREAT_PRESETS: MONTHLY_TREAT_PRESETS,
    getMonthKey: getMonthKey,
    getMonthLabelRu: getMonthLabelRu,
    formatDateYmd: formatDateYmd,
    getCurrentWeekStartYmd: getCurrentWeekStartYmd,
    getCafeCuisineById: getCafeCuisineById,
    detectCuisineIdFromText: detectCuisineIdFromText,
    normalizeCafeHistory: normalizeCafeHistory,
    upsertMonthlyCafeEntry: upsertMonthlyCafeEntry,
    removeMonthlyCafeEntry: removeMonthlyCafeEntry,
    getMonthlyCafeRecommendation: getMonthlyCafeRecommendation,
    normalizeMealHistory: normalizeMealHistory,
    classifyOffPlanDish: classifyOffPlanDish,
    recordPlanToHistory: recordPlanToHistory,
    addOffPlanLog: addOffPlanLog,
    removeOffPlanLog: removeOffPlanLog,
    getMonthlyBalanceStatus: getMonthlyBalanceStatus,
    buildCookAndThawSchedule: buildCookAndThawSchedule,
    getActiveSeason: getActiveSeason,
    getGoalProfile: getGoalProfile,
    normalizePerson: normalizePerson,
    normalizePrefs: normalizePrefs,
    calculatePersonNorm: calculatePersonNorm,
    computePersonDayScale: computePersonDayScale,
    getPrepBlocks: getPrepBlocks,
    getSlotBatchInfo: getSlotBatchInfo,
    filterRecipes: filterRecipes,
    generateWeeklyPlan: generateWeeklyPlan,
    swapMeal: swapMeal,
    swapDays: swapDays,
    setMeal: setMeal,
    estimateRecipeWeightGrams: estimateRecipeWeightGrams,
    calculatePersonWaterGoal: calculatePersonWaterGoal,
    formatShopAmount: formatShopAmount,
    encodeSyncPayload: encodeSyncPayload,
    decodeSyncPayload: decodeSyncPayload,
    buildRecipeMap: buildRecipeMap,
    computeDayTotals: computeDayTotals,
    computeDayBalance: computeDayBalance,
    computeDayCombinedInfo: computeDayCombinedInfo,
    computeWeekBalance: computeWeekBalance,
    computeWeekNutritionInsights: computeWeekNutritionInsights,
    getRecipeNutritionNotes: getRecipeNutritionNotes,
    buildShoppingList: buildShoppingList,
    formatPlanAsText: formatPlanAsText,
    formatShoppingListAsText: formatShoppingListAsText
  };

  PPApp.Planner = Planner;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Planner;
  }
})(typeof window !== 'undefined' ? window : globalThis);
