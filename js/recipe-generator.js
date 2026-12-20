(function (global) {
  'use strict';

  var PPApp = (global.PPApp = global.PPApp || {});

  // Database of balanced nutrition ingredients (macros per 100g or per 1 unit for eggs)
  var INGREDIENT_DB = [
    // --- Proteins ---
    { key: 'chicken', name: 'Куриное филе', aliases: ['курица', 'куриная грудка', 'грудка', 'филе курицы', 'куриное филе'], role: 'protein', subType: 'poultry', proteinType: 'poultry', per100: { kcal: 113, p: 23.6, f: 1.9, c: 0, fiber: 0 }, defaultAmount: 90, unit: 'г', aisle: 'meat', cookGroup: 'protein_pan' },
    { key: 'turkey', name: 'Филе индейки', aliases: ['индейка', 'грудка индейки', 'бедро индейки', 'филе индейки'], role: 'protein', subType: 'poultry', proteinType: 'poultry', per100: { kcal: 115, p: 22, f: 2.5, c: 0, fiber: 0 }, defaultAmount: 90, unit: 'г', aisle: 'meat', cookGroup: 'protein_pan' },
    { key: 'beef', name: 'Говядина нежирная', aliases: ['говядина', 'вырезка говядины', 'мясо', 'телятина'], role: 'protein', subType: 'meat', proteinType: 'meat', per100: { kcal: 158, p: 22, f: 7.5, c: 0, fiber: 0 }, defaultAmount: 90, unit: 'г', aisle: 'meat', cookGroup: 'protein_pan' },
    { key: 'horse_meat', name: 'Конина нежирная', aliases: ['конина', 'конина нежирная', 'филе конины'], role: 'protein', subType: 'meat', proteinType: 'meat', per100: { kcal: 143, p: 20.5, f: 6.5, c: 0, fiber: 0 }, defaultAmount: 90, unit: 'г', aisle: 'meat', cookGroup: 'protein_pan' },
    { key: 'veal_ribs', name: 'Ребра телятины', aliases: ['ребра телятины', 'телячьи ребра', 'ребрышки телятины'], role: 'protein', subType: 'meat', proteinType: 'meat', per100: { kcal: 178, p: 19.5, f: 11.0, c: 0, fiber: 0 }, defaultAmount: 95, unit: 'г', aisle: 'meat', cookGroup: 'protein_pan' },
    { key: 'duck_breast', name: 'Филе утиной грудки без кожи', aliases: ['утка', 'филе утки', 'утиная грудка', 'филе утиной грудки', 'филе утиной грудки без кожи'], role: 'protein', subType: 'poultry', proteinType: 'poultry', per100: { kcal: 135, p: 20.5, f: 5.5, c: 0, fiber: 0 }, defaultAmount: 90, unit: 'г', aisle: 'meat', cookGroup: 'protein_bake' },
    { key: 'pelmeni', name: 'Пельмени с индейкой или курицей', aliases: ['пельмени', 'пилмэн', 'домашние пельмени', 'пельмени с индейкой', 'пельмени с курицей', 'пельмени с индейкой или курицей'], role: 'protein', subType: 'poultry', proteinType: 'poultry', per100: { kcal: 185, p: 11.5, f: 5.5, c: 22.5, fiber: 1.5 }, defaultAmount: 145, unit: 'г', aisle: 'meat', cookGroup: 'grain' },
    { key: 'salmon_steak', name: 'Стейк семги', aliases: ['лосось', 'стейк лосося', 'семга', 'форель', 'стейк семги'], role: 'protein', subType: 'fatty_fish', proteinType: 'fish', isOmega3: true, per100: { kcal: 205, p: 20, f: 13, c: 0, fiber: 0 }, defaultAmount: 110, unit: 'г', aisle: 'meat', cookGroup: 'protein_bake' },
    { key: 'tuna_steak', name: 'Стейк тунца', aliases: ['стейк тунца', 'тунец стейк', 'свежий тунец'], role: 'protein', subType: 'fish', proteinType: 'fish', isOmega3: true, per100: { kcal: 130, p: 24.5, f: 3.0, c: 0, fiber: 0 }, defaultAmount: 105, unit: 'г', aisle: 'meat', cookGroup: 'protein_pan' },
    { key: 'pink_salmon', name: 'Филе горбуши', aliases: ['горбуша', 'филе горбуши', 'кета'], role: 'protein', subType: 'fish', proteinType: 'fish', isOmega3: true, per100: { kcal: 140, p: 20.5, f: 6.5, c: 0, fiber: 0 }, defaultAmount: 110, unit: 'г', aisle: 'meat', cookGroup: 'protein_bake' },
    { key: 'mackerel', name: 'Филе скумбрии', aliases: ['скумбрия', 'филе скумбрии'], role: 'protein', subType: 'fatty_fish', proteinType: 'fish', isOmega3: true, per100: { kcal: 191, p: 18, f: 13.2, c: 0, fiber: 0 }, defaultAmount: 110, unit: 'г', aisle: 'meat', cookGroup: 'protein_bake' },
    { key: 'white_fish', name: 'Филе минтая или хека', aliases: ['минтай', 'хек', 'треска', 'белая рыба', 'филе минтая', 'филе хека'], role: 'protein', subType: 'lean_fish', proteinType: 'fish', per100: { kcal: 78, p: 16.5, f: 1.0, c: 0, fiber: 0 }, defaultAmount: 120, unit: 'г', aisle: 'meat', cookGroup: 'protein_bake' },
    { key: 'tuna', name: 'Тунец в собственном соку', aliases: ['тунец', 'консервированный тунец'], role: 'protein', subType: 'canned_fish', proteinType: 'fish', per100: { kcal: 96, p: 21, f: 1.0, c: 0, fiber: 0 }, defaultAmount: 95, unit: 'г', aisle: 'meat', cookGroup: 'protein_raw' },
    { key: 'egg', name: 'Яйцо куриное', aliases: ['яйцо', 'яйца', 'яйца куриные', 'куриное яйцо'], role: 'protein', subType: 'egg', proteinType: 'dairy_egg', perUnit: { kcal: 74, p: 6.3, f: 5.0, c: 0.4, fiber: 0 }, defaultAmount: 2, unit: 'шт', aisle: 'dairy', cookGroup: 'egg' },
    { key: 'cottage_cheese', name: 'Творог 5%', aliases: ['творог', 'творог 5%', 'творог зерненый'], role: 'protein', subType: 'sweet_dairy', proteinType: 'dairy_egg', per100: { kcal: 121, p: 17.2, f: 5.0, c: 1.8, fiber: 0 }, defaultAmount: 140, unit: 'г', aisle: 'dairy', cookGroup: 'dairy_cold' },
    { key: 'soft_curd', name: 'Мягкий творог 0-5%', aliases: ['мягкий творог', 'творожок'], role: 'protein', subType: 'sweet_dairy', proteinType: 'dairy_egg', per100: { kcal: 85, p: 11, f: 2.5, c: 3.5, fiber: 0 }, defaultAmount: 130, unit: 'г', aisle: 'dairy', cookGroup: 'dairy_cold' },
    { key: 'tofu', name: 'Тофу', aliases: ['тофу', 'сыр тофу'], role: 'protein', subType: 'plant_protein', proteinType: 'plant', per100: { kcal: 95, p: 10.5, f: 5.5, c: 2.0, fiber: 0.8 }, defaultAmount: 110, unit: 'г', aisle: 'dairy', cookGroup: 'protein_pan' },

    // --- Complex Carbs ---
    { key: 'buckwheat', name: 'Гречка', aliases: ['гречка', 'гречневая крупа', 'греча'], role: 'carb', subType: 'grain', isComplex: true, per100: { kcal: 330, p: 12.6, f: 3.3, c: 62, fiber: 10 }, defaultAmount: 50, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'oats', name: 'Овсяные хлопья', aliases: ['овсянка', 'овсяные хлопья', 'геркулес'], role: 'carb', subType: 'sweet_grain', isComplex: true, per100: { kcal: 352, p: 12.3, f: 6.1, c: 60, fiber: 8 }, defaultAmount: 40, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'brown_rice', name: 'Бурый рис', aliases: ['рис', 'бурый рис', 'рис басмати'], role: 'carb', subType: 'grain', isComplex: true, per100: { kcal: 340, p: 7.5, f: 2.5, c: 72, fiber: 3.5 }, defaultAmount: 50, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'quinoa', name: 'Киноа', aliases: ['киноа'], role: 'carb', subType: 'grain', isComplex: true, per100: { kcal: 368, p: 14, f: 6, c: 57, fiber: 7 }, defaultAmount: 45, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'bulgur', name: 'Булгур', aliases: ['булгур', 'кускус'], role: 'carb', subType: 'grain', isComplex: true, per100: { kcal: 342, p: 12.3, f: 1.3, c: 63, fiber: 12 }, defaultAmount: 50, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'pasta', name: 'Паста цельнозерновая', aliases: ['паста', 'макароны', 'спагетти', 'цельнозерновая паста'], role: 'carb', subType: 'grain', isComplex: true, per100: { kcal: 340, p: 13, f: 2.2, c: 66, fiber: 7 }, defaultAmount: 50, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'bread', name: 'Хлеб цельнозерновой', aliases: ['хлеб', 'тост', 'цельнозерновой хлеб', 'хлебцы'], role: 'carb', subType: 'bread', isComplex: true, per100: { kcal: 245, p: 9, f: 3, c: 44, fiber: 6.5 }, defaultAmount: 50, unit: 'г', aisle: 'grains', cookGroup: 'bread' },
    { key: 'sweet_potato', name: 'Батат', aliases: ['батат', 'сладкий картофель'], role: 'carb', subType: 'root', isComplex: true, per100: { kcal: 86, p: 1.6, f: 0.1, c: 20, fiber: 3 }, defaultAmount: 160, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'potato', name: 'Картофель', aliases: ['картофель', 'картошка'], role: 'carb', subType: 'root', isComplex: false, per100: { kcal: 77, p: 2, f: 0.4, c: 16.5, fiber: 2.2 }, defaultAmount: 140, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'chickpeas', name: 'Нут отварной', aliases: ['нут', 'нут отварной', 'консервированный нут'], role: 'carb', subType: 'legume', proteinType: 'plant', isComplex: true, per100: { kcal: 164, p: 8.9, f: 2.6, c: 27, fiber: 7.6 }, defaultAmount: 70, unit: 'г', aisle: 'grains', cookGroup: 'veg_raw' },
    { key: 'lentils', name: 'Чечевица красная', aliases: ['чечевица', 'красная чечевица', 'зеленая чечевица'], role: 'carb', subType: 'legume', proteinType: 'plant', isComplex: true, per100: { kcal: 310, p: 24, f: 1.5, c: 46, fiber: 11 }, defaultAmount: 45, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'beans', name: 'Фасоль отварная', aliases: ['фасоль', 'красная фасоль', 'белая фасоль'], role: 'carb', subType: 'legume', proteinType: 'plant', isComplex: true, per100: { kcal: 127, p: 8.7, f: 0.5, c: 22.8, fiber: 6.4 }, defaultAmount: 80, unit: 'г', aisle: 'grains', cookGroup: 'veg_raw' },
    { key: 'rice_flour', name: 'Рисовая мука', aliases: ['рисовая мука', 'мука'], role: 'carb', subType: 'sweet_grain', isComplex: false, per100: { kcal: 366, p: 6, f: 1.4, c: 80, fiber: 2.4 }, defaultAmount: 25, unit: 'г', aisle: 'grains', cookGroup: 'grain' },

    // --- Veggies & Greens ---
    { key: 'cauliflower', name: 'Цветная капуста', aliases: ['цветная капуста'], role: 'veggie', per100: { kcal: 25, p: 1.9, f: 0.3, c: 5.0, fiber: 2.0 }, defaultAmount: 130, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'zucchini', name: 'Кабачок', aliases: ['кабачок', 'кабачки', 'цукини'], role: 'veggie', per100: { kcal: 24, p: 0.6, f: 0.3, c: 4.6, fiber: 1.0 }, defaultAmount: 140, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'eggplant', name: 'Баклажан', aliases: ['баклажан', 'баклажаны'], role: 'veggie', per100: { kcal: 25, p: 1.0, f: 0.2, c: 5.9, fiber: 3.0 }, defaultAmount: 130, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'cucumber', name: 'Огурец', aliases: ['огурец', 'огурцы'], role: 'veggie', per100: { kcal: 15, p: 0.8, f: 0.1, c: 2.8, fiber: 0.7 }, defaultAmount: 100, unit: 'г', aisle: 'produce', cookGroup: 'veg_raw' },
    { key: 'radish', name: 'Редис', aliases: ['редис', 'редиска'], role: 'veggie', per100: { kcal: 16, p: 1.2, f: 0.1, c: 3.4, fiber: 1.6 }, defaultAmount: 80, unit: 'г', aisle: 'produce', cookGroup: 'veg_raw' },
    { key: 'tomato', name: 'Томаты', aliases: ['томаты', 'помидор', 'помидоры', 'черри', 'томаты черри'], role: 'veggie', per100: { kcal: 20, p: 1.1, f: 0.2, c: 3.8, fiber: 1.2 }, defaultAmount: 110, unit: 'г', aisle: 'produce', cookGroup: 'veg_raw' },
    { key: 'bell_pepper', name: 'Перец болгарский', aliases: ['перец', 'болгарский перец', 'сладкий перец'], role: 'veggie', per100: { kcal: 27, p: 1.3, f: 0.3, c: 5.3, fiber: 1.7 }, defaultAmount: 80, unit: 'г', aisle: 'produce', cookGroup: 'veg_raw' },
    { key: 'spinach', name: 'Шпинат', aliases: ['шпинат'], role: 'veggie', per100: { kcal: 23, p: 2.9, f: 0.4, c: 2.0, fiber: 2.2 }, defaultAmount: 50, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'lettuce', name: 'Салат листовой', aliases: ['салат', 'листья салата', 'руккола', 'айсберг', 'зелень'], role: 'veggie', per100: { kcal: 16, p: 1.4, f: 0.2, c: 2.2, fiber: 1.3 }, defaultAmount: 50, unit: 'г', aisle: 'produce', cookGroup: 'veg_raw' },
    { key: 'cabbage', name: 'Капуста свежая', aliases: ['капуста', 'белокочанная капуста', 'пекинская капуста'], role: 'veggie', per100: { kcal: 25, p: 1.8, f: 0.1, c: 4.7, fiber: 2.0 }, defaultAmount: 100, unit: 'г', aisle: 'produce', cookGroup: 'veg_raw' },
    { key: 'carrot', name: 'Морковь', aliases: ['морковь', 'морковка'], role: 'veggie', per100: { kcal: 35, p: 1.3, f: 0.1, c: 6.9, fiber: 2.4 }, defaultAmount: 60, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'onion', name: 'Лук репчатый', aliases: ['лук', 'репчатый лук', 'лук порей'], role: 'veggie', per100: { kcal: 41, p: 1.4, f: 0.2, c: 8.2, fiber: 1.7 }, defaultAmount: 35, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'mushrooms', name: 'Шампиньоны', aliases: ['шампиньоны', 'грибы'], role: 'veggie', per100: { kcal: 27, p: 4.3, f: 1.0, c: 1.0, fiber: 1.0 }, defaultAmount: 110, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'green_beans', name: 'Стручковая фасоль', aliases: ['стручковая фасоль', 'зеленая фасоль'], role: 'veggie', per100: { kcal: 31, p: 2.0, f: 0.2, c: 5.0, fiber: 2.7 }, defaultAmount: 120, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'pumpkin', name: 'Тыква', aliases: ['тыква'], role: 'veggie', per100: { kcal: 26, p: 1.0, f: 0.1, c: 6.5, fiber: 2.0 }, defaultAmount: 130, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },
    { key: 'beet', name: 'Свекла', aliases: ['свекла', 'свёкла'], role: 'veggie', per100: { kcal: 43, p: 1.6, f: 0.2, c: 9.6, fiber: 2.8 }, defaultAmount: 100, unit: 'г', aisle: 'produce', cookGroup: 'veg_cook' },

    // --- Fruits & Berries ---
    { key: 'berries', name: 'Ягоды', aliases: ['ягоды', 'малина', 'клубника', 'черника', 'голубика', 'смородина'], role: 'fruit', per100: { kcal: 45, p: 1.0, f: 0.4, c: 9.0, fiber: 3.5 }, defaultAmount: 60, unit: 'г', aisle: 'fruits', cookGroup: 'fruit' },
    { key: 'banana', name: 'Банан', aliases: ['банан', 'бананы'], role: 'fruit', per100: { kcal: 89, p: 1.1, f: 0.3, c: 21, fiber: 2.6 }, defaultAmount: 80, unit: 'г', aisle: 'fruits', cookGroup: 'fruit' },
    { key: 'apple', name: 'Яблоко', aliases: ['яблоко', 'яблоки'], role: 'fruit', per100: { kcal: 52, p: 0.4, f: 0.4, c: 11.8, fiber: 2.4 }, defaultAmount: 130, unit: 'г', aisle: 'fruits', cookGroup: 'fruit' },
    { key: 'pear', name: 'Груша', aliases: ['груша', 'груши'], role: 'fruit', per100: { kcal: 57, p: 0.4, f: 0.3, c: 13, fiber: 3.1 }, defaultAmount: 120, unit: 'г', aisle: 'fruits', cookGroup: 'fruit' },
    { key: 'kiwi', name: 'Киви', aliases: ['киви'], role: 'fruit', per100: { kcal: 61, p: 1.1, f: 0.5, c: 12, fiber: 3.0 }, defaultAmount: 90, unit: 'г', aisle: 'fruits', cookGroup: 'fruit' },

    // --- Healthy Fats & Dairy ---
    { key: 'olive_oil', name: 'Оливковое масло', aliases: ['оливковое масло', 'масло', 'растительное масло'], role: 'fat', isHealthyFat: true, per100: { kcal: 884, p: 0, f: 100, c: 0, fiber: 0 }, defaultAmount: 6, unit: 'мл', aisle: 'pantry', cookGroup: 'fat_dress' },
    { key: 'nuts', name: 'Грецкие орехи или миндаль', aliases: ['орехи', 'грецкие орехи', 'миндаль', 'фундук', 'кешью'], role: 'fat', isHealthyFat: true, per100: { kcal: 640, p: 16, f: 60, c: 10, fiber: 7 }, defaultAmount: 12, unit: 'г', aisle: 'pantry', cookGroup: 'fat_dress' },
    { key: 'chia', name: 'Семена чиа', aliases: ['чиа', 'семена чиа', 'семена льна'], role: 'fat', isHealthyFat: true, per100: { kcal: 486, p: 16.5, f: 30.7, c: 42, fiber: 34 }, defaultAmount: 10, unit: 'г', aisle: 'pantry', cookGroup: 'fat_dress' },
    { key: 'hummus', name: 'Хумус', aliases: ['хумус'], role: 'fat', isHealthyFat: true, proteinType: 'plant', per100: { kcal: 166, p: 7.9, f: 9.6, c: 14.3, fiber: 6.0 }, defaultAmount: 45, unit: 'г', aisle: 'pantry', cookGroup: 'fat_dress' },
    { key: 'light_cheese', name: 'Сыр легкий', aliases: ['сыр', 'легкий сыр', 'моцарелла'], role: 'dairy', proteinType: 'dairy_egg', per100: { kcal: 245, p: 26, f: 15, c: 0, fiber: 0 }, defaultAmount: 30, unit: 'г', aisle: 'dairy', cookGroup: 'dairy_cold' },
    { key: 'feta', name: 'Сыр фета', aliases: ['фета', 'сыр фета', 'брынза'], role: 'dairy', proteinType: 'dairy_egg', per100: { kcal: 264, p: 14, f: 21, c: 4, fiber: 0 }, defaultAmount: 40, unit: 'г', aisle: 'dairy', cookGroup: 'dairy_cold' },
    { key: 'greek_yogurt', name: 'Йогурт греческий', aliases: ['йогурт', 'греческий йогурт', 'натуральный йогурт'], role: 'dairy', proteinType: 'dairy_egg', per100: { kcal: 66, p: 8.5, f: 2.0, c: 3.5, fiber: 0 }, defaultAmount: 100, unit: 'г', aisle: 'dairy', cookGroup: 'dairy_cold' },
    { key: 'milk', name: 'Молоко', aliases: ['молоко', 'овсяное молоко', 'миндальное молоко'], role: 'dairy', proteinType: 'dairy_egg', per100: { kcal: 45, p: 2.9, f: 1.5, c: 4.8, fiber: 0 }, defaultAmount: 100, unit: 'мл', aisle: 'dairy', cookGroup: 'dairy_cold' },
    { key: 'millet', name: 'Пшено', aliases: ['пшено', 'пшенка', 'пшенная крупа'], role: 'carb', subType: 'sweet_grain', isComplex: true, per100: { kcal: 348, p: 11.5, f: 3.3, c: 66.5, fiber: 3.6 }, defaultAmount: 45, unit: 'г', aisle: 'grains', cookGroup: 'grain' },
    { key: 'lavash', name: 'Лаваш цельнозерновой', aliases: ['лаваш', 'лепешка', 'цельнозерновой лаваш'], role: 'carb', subType: 'bread', isComplex: true, per100: { kcal: 235, p: 8.5, f: 1.5, c: 46, fiber: 4.5 }, defaultAmount: 55, unit: 'г', aisle: 'grains', cookGroup: 'bread' },
    { key: 'pickle', name: 'Огурец соленый', aliases: ['соленый огурец', 'огурец соленый', 'соленые огурцы', 'маринованный огурец'], role: 'veggie', per100: { kcal: 13, p: 0.8, f: 0.1, c: 2.2, fiber: 1.2 }, defaultAmount: 50, unit: 'г', aisle: 'produce', cookGroup: 'veg_raw' },
    { key: 'honey', name: 'Мед', aliases: ['мед', 'мёд'], role: 'fat', per100: { kcal: 304, p: 0.3, f: 0, c: 82, fiber: 0 }, defaultAmount: 5, unit: 'г', aisle: 'pantry', cookGroup: 'fat_dress' },
    { key: 'cocoa', name: 'Какао-порошок', aliases: ['какао', 'какао-порошок', 'какао порошок'], role: 'pantry', per100: { kcal: 228, p: 24, f: 14, c: 10, fiber: 33 }, defaultAmount: 7, unit: 'г', aisle: 'pantry', cookGroup: 'seasoning' }
  ];

  var QUICK_INGREDIENTS = [
    {
      group: 'Белок',
      items: ['Курица', 'Индейка', 'Говядина', 'Конина', 'Филе утки', 'Минтай', 'Горбуша', 'Скумбрия', 'Тунец', 'Яйца', 'Творог', 'Стейк семги', 'Стейк тунца']
    },
    {
      group: 'Сложные углеводы',
      items: ['Гречка', 'Овсянка', 'Пшено', 'Картофель', 'Бурый рис', 'Булгур', 'Паста', 'Фасоль', 'Чечевица', 'Лаваш', 'Цельнозерновой хлеб', 'Рисовая мука']
    },
    {
      group: 'Овощи и фрукты',
      items: ['Капуста', 'Морковь', 'Свекла', 'Кабачок', 'Огурец', 'Томаты', 'Болгарский перец', 'Стручковая фасоль', 'Тыква', 'Шампиньоны', 'Яблоко', 'Банан', 'Груша']
    },
    {
      group: 'Полезные жиры и молочка',
      items: ['Оливковое масло', 'Сыр', 'Греческий йогурт', 'Молоко', 'Орехи']
    }
  ];

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^\p{L}\p{N}\s%-]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function matchIngredient(rawName) {
    var norm = normalizeText(rawName);
    if (!norm) return null;

    var best = null;
    var bestScore = 0;

    INGREDIENT_DB.forEach(function (entry) {
      if (entry.key === 'pasta' && norm.indexOf('томатн') !== -1) return;
      if (entry.key === 'cucumber' && norm.indexOf('солен') !== -1) return;
      var candidates = [entry.name].concat(entry.aliases || []);
      candidates.forEach(function (cand) {
        var cNorm = normalizeText(cand);
        if (!cNorm) return;
        if (norm === cNorm) {
          if (100 > bestScore) {
            bestScore = 100;
            best = entry;
          }
        } else if (norm.indexOf(cNorm) !== -1 || cNorm.indexOf(norm) !== -1) {
          var score = Math.min(norm.length, cNorm.length) + 10;
          if (score > bestScore) {
            bestScore = score;
            best = entry;
          }
        }
      });
    });

    if (best) {
      return Object.assign({}, best, { isUnknown: false });
    }

    var cleanDisplay = String(rawName || '').trim();
    cleanDisplay = cleanDisplay.charAt(0).toUpperCase() + cleanDisplay.slice(1);
    return {
      key: 'custom_' + norm,
      name: cleanDisplay,
      role: 'veggie',
      subType: 'custom',
      per100: { kcal: 70, p: 3, f: 1.5, c: 11, fiber: 2.5 },
      defaultAmount: 100,
      unit: 'г',
      aisle: 'custom',
      cookGroup: 'veg_cook',
      isUnknown: true
    };
  }

  function parseUserIngredients(rawInput) {
    var list = [];
    if (Array.isArray(rawInput)) {
      list = rawInput;
    } else if (typeof rawInput === 'string') {
      list = rawInput.split(/[,\n;]+/);
    }

    var seen = {};
    var result = [];
    list.forEach(function (item) {
      var trimmed = String(item || '').trim();
      if (!trimmed) return;
      var matched = matchIngredient(trimmed);
      if (matched && !seen[matched.key]) {
        seen[matched.key] = true;
        result.push(matched);
      }
    });
    return result;
  }

  function calcIngredientMacros(item, amount) {
    if (item.perUnit) {
      return {
        kcal: item.perUnit.kcal * amount,
        p: item.perUnit.p * amount,
        f: item.perUnit.f * amount,
        c: item.perUnit.c * amount,
        fiber: item.perUnit.fiber * amount
      };
    }
    var factor = amount / 100;
    return {
      kcal: item.per100.kcal * factor,
      p: item.per100.p * factor,
      f: item.per100.f * factor,
      c: item.per100.c * factor,
      fiber: item.per100.fiber * factor
    };
  }

  function inferCategory(items, requestedCat) {
    if (requestedCat && requestedCat !== 'auto') return requestedCat;

    var hasMeatOrFish = items.some(function (i) {
      return i.subType === 'poultry' || i.subType === 'meat' || i.subType === 'fish' || i.subType === 'fatty_fish' || i.subType === 'lean_fish' || i.subType === 'canned_fish';
    });
    var hasHeavyCarb = items.some(function (i) {
      return i.subType === 'grain' || i.subType === 'root' || i.subType === 'legume';
    });
    var hasSweet = items.some(function (i) {
      return i.role === 'fruit' || i.subType === 'sweet_grain' || i.subType === 'sweet_dairy' || i.key === 'honey' || i.key === 'cocoa';
    });
    var hasEggOrBread = items.some(function (i) {
      return i.key === 'egg' || i.key === 'bread';
    });

    if (hasMeatOrFish) {
      return hasHeavyCarb ? 'lunch' : 'dinner';
    }
    if (hasSweet && !hasMeatOrFish) {
      return items.every(function (i) { return i.role === 'fruit'; }) ? 'fruit' : 'breakfast';
    }
    if (hasEggOrBread) {
      return 'breakfast';
    }
    return hasHeavyCarb ? 'lunch' : 'dinner';
  }

  function inferStyle(items, category, requestedStyle, variant) {
    if (requestedStyle && requestedStyle !== 'auto') return requestedStyle;

    var hasSweet = items.some(function (i) {
      return i.role === 'fruit' || i.subType === 'sweet_grain' || i.subType === 'sweet_dairy' || i.key === 'honey' || i.key === 'cocoa';
    });
    var hasFish = items.some(function (i) { return i.proteinType === 'fish'; });
    var hasRawFish = items.some(function (i) { return i.key === 'tuna'; });
    var hasEgg = items.some(function (i) { return i.key === 'egg'; });
    var hasOats = items.some(function (i) { return i.key === 'oats'; });
    var hasCookableMeatOrVeg = items.some(function (i) {
      return i.cookGroup === 'protein_pan' || i.cookGroup === 'protein_bake' || i.cookGroup === 'veg_cook';
    });

    if (hasSweet && !hasCookableMeatOrVeg) {
      if (hasOats && hasEgg) return variant % 2 === 0 ? 'pan' : 'raw';
      if (category === 'fruit' || !hasOats) return 'raw';
      return variant % 2 === 0 ? 'pan' : 'raw';
    }

    if (hasRawFish && !hasCookableMeatOrVeg) return 'raw';

    var styles = hasFish ? ['oven', 'pan', 'bowl'] : ['pan', 'oven', 'bowl'];
    if (!hasCookableMeatOrVeg) return 'raw';
    return styles[variant % styles.length];
  }

  function joinNames(arr) {
    if (arr.length === 0) return '';
    if (arr.length === 1) return arr[0];
    if (arr.length === 2) return arr[0] + ' и ' + arr[1];
    return arr.slice(0, -1).join(', ') + ' и ' + arr[arr.length - 1];
  }

  function buildTitleAndSteps(items, category, style, variant) {
    var proteins = items.filter(function (i) { return i.role === 'protein' || i.key === 'feta' || i.key === 'light_cheese'; });
    var grains = items.filter(function (i) { return i.cookGroup === 'grain'; });
    var breads = items.filter(function (i) { return i.cookGroup === 'bread'; });
    var vegCook = items.filter(function (i) { return i.cookGroup === 'veg_cook'; });
    var vegRaw = items.filter(function (i) { return i.cookGroup === 'veg_raw'; });
    var fruits = items.filter(function (i) { return i.role === 'fruit'; });
    var fats = items.filter(function (i) { return i.role === 'fat'; });
    var dairy = items.filter(function (i) { return i.role === 'dairy'; });

    var mainNames = proteins.concat(grains).concat(fruits).slice(0, 3).map(function (i) { return i.name.toLowerCase(); });
    if (mainNames.length === 0) {
      mainNames = items.slice(0, 3).map(function (i) { return i.name.toLowerCase(); });
    }

    var isSweet = fruits.length > 0 || items.some(function (i) { return i.subType === 'sweet_grain' || i.subType === 'sweet_dairy' || i.key === 'honey' || i.key === 'cocoa'; });
    var hasMeatOrFish = items.some(function (i) { return i.subType === 'poultry' || i.subType === 'meat' || i.proteinType === 'fish'; });
    var hasEgg = items.some(function (i) { return i.key === 'egg'; });
    var hasOats = items.some(function (i) { return i.key === 'oats'; });
    var hasCurd = items.some(function (i) { return i.key === 'cottage_cheese' || i.key === 'soft_curd'; });

    var steps = [];
    var title = '';
    var emoji = '🥗';
    var timeMin = 15;

    // 1. Sweet / Cottage-cheese / Syrniki Breakfast & Snack branch
    if (hasCurd && hasEgg && !hasMeatOrFish && style !== 'raw') {
      emoji = '🥞';
      timeMin = 15;
      var syrExtras = items.filter(function (i) { return i.key !== 'cottage_cheese' && i.key !== 'soft_curd' && i.key !== 'egg' && i.key !== 'oats' && i.key !== 'rice_flour'; });
      var flourText = grains.some(function (g) { return g.key === 'rice_flour'; }) ? 'рисовой мукой' : (hasOats ? 'овсяной мукой' : 'ложкой муки');
      var isSavorySyr = items.some(function (i) { return i.key === 'light_cheese' || i.key === 'feta' || i.role === 'veggie'; });
      title = (isSavorySyr ? 'Соленые сырники: ' : 'Нежные сырники: ') +
        (joinNames(syrExtras.slice(0, 2).map(function (i) { return i.name.toLowerCase(); })) || 'классические');
      steps.push('Разомните творог вилкой, добавьте яйцо и ' + (hasOats ? 'измельченные в муку овсяные хлопья' : flourText) + ', хорошо перемешайте.');
      if (syrExtras.length > 0 && isSavorySyr) {
        steps.push('Вмешайте ' + joinNames(syrExtras.map(function (i) { return i.name.toLowerCase(); })) + ', сформируйте влажными руками аккуратные шайбочки.');
      } else {
        steps.push('Влажными руками сформируйте небольшие сырники.');
      }
      if (style === 'oven') {
        timeMin = 20;
        steps.push('Выложите на пергамент и запекайте при 180 °C около 18–20 минут.' + (!isSavorySyr && syrExtras.length > 0 ? ' Подавайте с: ' + joinNames(syrExtras.map(function (i) { return i.name.toLowerCase(); })) + '.' : ''));
      } else {
        steps.push('Обжарьте на сухой антипригарной сковороде под крышкой по 3–4 минуты с каждой стороны.' + (!isSavorySyr && syrExtras.length > 0 ? ' Подавайте с: ' + joinNames(syrExtras.map(function (i) { return i.name.toLowerCase(); })) + '.' : ''));
      }
      return { title: title, steps: steps, emoji: emoji, timeMin: timeMin };
    }

    if (isSweet && !hasMeatOrFish) {
      emoji = fruits.length > 0 ? '🍓' : '🥣';
      if (hasOats && hasEgg && style === 'pan') {
        title = 'Овсяноблин с начинкой (' + joinNames(items.filter(function (i) { return i.key !== 'oats' && i.key !== 'egg'; }).slice(0, 2).map(function (i) { return i.name.toLowerCase(); })) + ')';
        timeMin = 12;
        steps.push('Смешайте овсяные хлопья и яйцо (при наличии молока или йогурта добавьте 2–3 ст. л.), оставьте на 2 минуты.');
        steps.push('Вылейте массу на разогретую антипригарную сковороду и обжарьте под крышкой по 2–3 минуты с каждой стороны.');
        steps.push('Выложите сверху ' + (joinNames(fruits.concat(dairy).concat(fats).map(function (i) { return i.name.toLowerCase(); })) || 'остальные ингредиенты') + ' и сложите пополам.');
      } else if (hasOats && style !== 'raw') {
        title = 'Теплая сбалансированная овсянка: ' + joinNames(fruits.concat(fats).concat(dairy).slice(0, 2).map(function (i) { return i.name.toLowerCase(); }));
        timeMin = 10;
        steps.push('Залейте овсяные хлопья водой или молоком (1:3) и варите на среднем огне 5–7 минут до мягкости.');
        if (fruits.length > 0) steps.push('Нарежьте ' + joinNames(fruits.map(function (i) { return i.name.toLowerCase(); })) + ' и добавьте в теплую кашу.');
        if (fats.length > 0 || dairy.length > 0) steps.push('Сверху дополните: ' + joinNames(fats.concat(dairy).map(function (i) { return i.name.toLowerCase(); })) + '.');
      } else if (hasCurd && variant % 2 === 1) {
        title = 'Нежный творожный мусс с ' + joinNames(fruits.concat(fats).slice(0, 2).map(function (i) { return i.name.toLowerCase(); }));
        timeMin = 5;
        steps.push('Поместите творог' + (dairy.some(function (d) { return d.key === 'milk' || d.key === 'greek_yogurt'; }) ? ' с молоком или йогуртом' : '') + ' и мягкие фрукты в чашу блендера.');
        steps.push('Взбейте до однородного воздушного крема и выложите в пиалу.');
        if (fats.length > 0) steps.push('Посыпьте сверху: ' + joinNames(fats.map(function (i) { return i.name.toLowerCase(); })) + '.');
      } else {
        title = 'Сбалансированный боул: ' + joinNames(items.slice(0, 3).map(function (i) { return i.name.toLowerCase(); }));
        timeMin = 5;
        if (hasOats) {
          steps.push('Залейте овсяные хлопья молоком или йогуртом (и семенами чиа при наличии) и дайте настояться 15–20 минут или оставьте на ночь.');
        } else {
          steps.push('Подготовьте основу в глубокой пиале: выложите ' + (joinNames(proteins.concat(dairy).map(function (i) { return i.name.toLowerCase(); })) || 'базовые ингредиенты') + '.');
        }
        if (fruits.length > 0) steps.push('Нарежьте кусочками ' + joinNames(fruits.map(function (i) { return i.name.toLowerCase(); })) + ' и добавьте сверху.');
        if (fats.length > 0) steps.push('Дополните полезными жирами: ' + joinNames(fats.map(function (i) { return i.name.toLowerCase(); })) + '.');
      }
      return { title: title, steps: steps, emoji: emoji, timeMin: timeMin };
    }

    // 2. Egg-based breakfast / light dinner
    if (hasEgg && !hasMeatOrFish && style !== 'raw') {
      emoji = '🍳';
      timeMin = 12;
      var extras = vegCook.concat(vegRaw).concat(proteins.filter(function (p) { return p.key !== 'egg'; }));
      title = (variant % 2 === 0 ? 'Сбалансированный омлет: ' : 'Сковорода с яйцом и ') + (joinNames(extras.slice(0, 2).map(function (i) { return i.name.toLowerCase(); })) || 'зеленью');
      if (vegCook.length > 0) {
        steps.push('Нарежьте ' + joinNames(vegCook.map(function (i) { return i.name.toLowerCase(); })) + ' и слегка припустите на сковороде 3–4 минуты.');
      }
      steps.push('Взбейте яйца с солью и специями (при желании добавьте ложку молока или воды) и вылейте в сковороду.');
      steps.push('Готовьте под крышкой на среднем огне 4–5 минут.' + (breads.length + grains.length + vegRaw.length > 0 ? ' Подавайте с: ' + joinNames(breads.concat(grains).concat(vegRaw).map(function (i) { return i.name.toLowerCase(); })) + '.' : ''));
      return { title: title, steps: steps, emoji: emoji, timeMin: timeMin };
    }

    // 3. Raw / Salad / Bowl without cooking
    if (style === 'raw') {
      emoji = '🥗';
      timeMin = 10;
      title = 'Гарвардский салат-боул: ' + joinNames(mainNames);
      if (grains.length > 0) {
        steps.push('Если крупа (' + joinNames(grains.map(function (i) { return i.name.toLowerCase(); })) + ') еще не отварена, приготовьте ее заранее или до готовности.');
      }
      if (vegRaw.length + vegCook.length > 0) {
        steps.push('Нарежьте овощи и зелень: ' + joinNames(vegRaw.concat(vegCook).map(function (i) { return i.name.toLowerCase(); })) + '.');
      }
      steps.push('Соберите в глубокой тарелке все компоненты' + (proteins.length > 0 ? ', добавив ' + joinNames(proteins.map(function (i) { return i.name.toLowerCase(); })) : '') + ', и заправьте ' + (fats.length > 0 ? joinNames(fats.map(function (i) { return i.name.toLowerCase(); })) : 'лимонным соком и специями') + '.');
      return { title: title, steps: steps, emoji: emoji, timeMin: timeMin };
    }

    // 4. Oven baked savory meal
    if (style === 'oven') {
      emoji = items.some(function (i) { return i.proteinType === 'fish'; }) ? '🐟' : '🍲';
      timeMin = 25;
      title = 'Запеченное блюдо: ' + joinNames(mainNames);
      if (grains.length > 0) {
        steps.push('Поставьте вариться гарнир (' + joinNames(grains.map(function (i) { return i.name.toLowerCase(); })) + ') до готовности согласно инструкции.');
      }
      if (proteins.length > 0) {
        steps.push('Подготовьте ' + joinNames(proteins.map(function (i) { return i.name.toLowerCase(); })) + ': посолите, добавьте любимые специи и выложите в форму для запекания.');
      }
      if (vegCook.length > 0) {
        steps.push('Разложите рядом нарезанные овощи (' + joinNames(vegCook.map(function (i) { return i.name.toLowerCase(); })) + '), сбрызните маслом и запекайте при 180 °C 18–25 минут.');
      } else {
        steps.push('Запекайте при 180 °C 15–20 минут до готовности.');
      }
      steps.push('Подавайте с теплым гарниром' + (vegRaw.length + fats.length > 0 ? ' и свежим дополнением (' + joinNames(vegRaw.concat(fats).map(function (i) { return i.name.toLowerCase(); })) + ')' : '') + '.');
      return { title: title, steps: steps, emoji: emoji, timeMin: timeMin };
    }

    // 5. Skillet / Bowl savory meal
    emoji = style === 'bowl' ? '🥣' : '🍳';
    timeMin = 20;
    title = (style === 'bowl' ? 'Теплый боул: ' : 'На сковороде: ') + joinNames(mainNames);
    if (grains.length > 0) {
      steps.push('Отварите гарнир (' + joinNames(grains.map(function (i) { return i.name.toLowerCase(); })) + ') в подсоленной воде до готовности.');
    }
    if (proteins.length > 0) {
      steps.push('Нарежьте ' + joinNames(proteins.map(function (i) { return i.name.toLowerCase(); })) + ' и приготовьте на разогретой антипригарной сковороде (с каплей масла или воды) 6–10 минут до готовности.');
    }
    if (vegCook.length > 0) {
      steps.push('Добавьте ' + joinNames(vegCook.map(function (i) { return i.name.toLowerCase(); })) + ' и потушите под крышкой еще 5–8 минут до мягкости овощей.');
    }
    steps.push('Выложите на тарелку по принципу Гарвардской тарелки' + (vegRaw.length + fats.length > 0 ? ', дополнив: ' + joinNames(vegRaw.concat(fats).map(function (i) { return i.name.toLowerCase(); })) : '') + '.');

    return { title: title, steps: steps, emoji: emoji, timeMin: timeMin };
  }

  function buildRecipeFromItems(items, options) {
    var opts = Object.assign({ category: 'auto', style: 'auto', variant: 0 }, options || {});
    if (!items || items.length === 0) return null;

    var category = inferCategory(items, opts.category);
    var style = inferStyle(items, category, opts.style, Number(opts.variant) || 0);
    var built = buildTitleAndSteps(items, category, style, Number(opts.variant) || 0);

    var hasAnyFat = items.some(function (i) { return i.role === 'fat' || i.isOmega3 || i.key === 'egg' || i.key === 'feta' || i.key === 'light_cheese'; });
    var hasVeggies = items.some(function (i) { return i.role === 'veggie' || i.role === 'fruit'; });
    var hasComplexCarbs = items.some(function (i) { return i.role === 'carb' && i.isComplex; });
    var hasHealthyFats = items.some(function (i) { return i.isHealthyFat || i.isOmega3; });
    var hasProtein = items.some(function (i) { return i.role === 'protein' || i.proteinType; });

    var ingredients = [];
    var totalKcal = 0, totalP = 0, totalF = 0, totalC = 0, totalFib = 0;
    var proteinType = 'plant';

    items.forEach(function (item) {
      var amt = item.defaultAmount;
      if (category === 'fruit' && (item.role === 'protein' || item.role === 'carb') && item.unit === 'г') {
        amt = Math.round(amt * 0.75);
      }
      var m = calcIngredientMacros(item, amt);
      totalKcal += m.kcal;
      totalP += m.p;
      totalF += m.f;
      totalC += m.c;
      totalFib += m.fiber;

      if (item.proteinType) {
        if (item.proteinType === 'fish' || item.proteinType === 'poultry' || item.proteinType === 'meat') {
          proteinType = item.proteinType;
        } else if (proteinType === 'plant') {
          proteinType = item.proteinType;
        }
      }

      ingredients.push({
        name: item.name,
        amount: amt,
        unit: item.unit,
        aisle: item.aisle
      });
    });

    ingredients.push({
      name: 'Соль и специи',
      amount: 0,
      unit: 'по вкусу',
      aisle: 'pantry'
    });

    var tags = [];
    if (built.timeMin <= 15) tags.push('quick');
    if (totalP >= 20) tags.push('high-protein');
    if (items.every(function (i) { return i.subType !== 'poultry' && i.subType !== 'meat' && i.proteinType !== 'fish'; })) {
      tags.push('vegetarian');
    }
    if (items.every(function (i) { return i.role !== 'dairy' && i.subType !== 'sweet_dairy'; })) {
      tags.push('dairy-free');
    }
    if (items.some(function (i) { return i.isOmega3; })) tags.push('omega-3');
    if (hasComplexCarbs) tags.push('complex-carbs');
    if (hasHealthyFats) tags.push('healthy-fats');
    if (totalFib >= 5) tags.push('high-fiber');

    var gradients = {
      breakfast: ['#FDE68A', '#F59E0B'],
      lunch: ['#A7F3D0', '#059669'],
      dinner: ['#C7D2FE', '#4F46E5'],
      fruit: ['#FBCFE8', '#DB2777']
    };

    var missingPillars = [];
    if (!hasProtein) missingPillars.push('Добавьте источник белка (курица, индейка, рыба, яйца, творог или тофу).');
    if (!hasVeggies) missingPillars.push('Добавьте свежие овощи, зелень или ягоды для клетчатки и витаминов.');
    if (!hasComplexCarbs && (category === 'breakfast' || category === 'lunch')) {
      missingPillars.push('Для длительной сытости подойдут сложные углеводы (гречка, киноа, овсянка или цельнозерновой хлеб).');
    }
    if (!hasAnyFat) missingPillars.push('Добавьте 1 ч. л. оливкового масла, горсть орехов или семян для усвоения витаминов.');

    var recipe = {
      id: 'gen_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
      title: built.title,
      category: category,
      emoji: built.emoji,
      gradient: gradients[category] || gradients.lunch,
      timeMin: built.timeMin,
      servings: 1,
      calories: Math.round(totalKcal),
      protein: Math.round(totalP * 10) / 10,
      fat: Math.round(totalF * 10) / 10,
      carbs: Math.round(totalC * 10) / 10,
      fiber: Math.round(totalFib * 10) / 10,
      proteinType: proteinType,
      hasVeggies: hasVeggies,
      hasComplexCarbs: hasComplexCarbs,
      hasHealthyFats: hasHealthyFats,
      description: 'Сгенерировано из выбранных продуктов по принципам сбалансированного питания.',
      tags: tags,
      ingredients: ingredients,
      steps: built.steps
    };

    return {
      recipe: recipe,
      usedNames: items.map(function (i) { return i.name; }),
      missingPillars: missingPillars
    };
  }

  function generateRecipe(rawInput, options) {
    var items = parseUserIngredients(rawInput);
    if (items.length === 0) return null;
    var built = buildRecipeFromItems(items, options);
    return {
      recipe: built.recipe,
      parsedItems: items,
      missingPillars: built.missingPillars
    };
  }

  function pickRotated(arr, offset, count) {
    if (!arr || arr.length === 0) return [];
    var res = [];
    var max = Math.min(count, arr.length);
    for (var i = 0; i < max; i++) {
      res.push(arr[(offset + i) % arr.length]);
    }
    return res;
  }

  function dedupeItems(list) {
    var seen = {};
    var out = [];
    list.forEach(function (it) {
      if (it && !seen[it.key]) {
        seen[it.key] = true;
        out.push(it);
      }
    });
    return out;
  }

  function buildCandidateSubsets(items, options) {
    var opts = Object.assign({ category: 'auto', style: 'auto', variant: 0 }, options || {});
    var v = Math.max(0, Number(opts.variant) || 0);

    var savoryProteins = items.filter(function (i) {
      return i.role === 'protein' && i.subType !== 'sweet_dairy';
    });
    var mainSavoryProteins = savoryProteins.filter(function (i) { return i.key !== 'egg'; });
    var eggs = items.filter(function (i) { return i.key === 'egg'; });

    var sweetDairy = items.filter(function (i) {
      return i.subType === 'sweet_dairy' || i.key === 'greek_yogurt' || i.key === 'milk';
    });
    var savoryCarbs = items.filter(function (i) {
      return i.role === 'carb' && i.subType !== 'sweet_grain';
    });
    var sweetCarbs = items.filter(function (i) {
      return i.subType === 'sweet_grain';
    });
    var veggies = items.filter(function (i) { return i.role === 'veggie'; });
    var fruits = items.filter(function (i) { return i.role === 'fruit'; });
    var savoryFats = items.filter(function (i) {
      return i.key === 'olive_oil' || i.key === 'hummus' || i.key === 'light_cheese' || i.key === 'feta';
    });
    var sweetFats = items.filter(function (i) {
      return i.key === 'nuts' || i.key === 'chia' || i.key === 'honey' || i.key === 'cocoa';
    });

    var specs = [];

    // 1. Savory main-protein dishes (1 protein + 1 carb + 1-2 veggies + 1 fat)
    for (var pIdx = 0; pIdx < mainSavoryProteins.length; pIdx++) {
      var prot = mainSavoryProteins[(pIdx + v) % mainSavoryProteins.length];
      var sCarb = pickRotated(savoryCarbs, pIdx + v, 1);
      var sVeg = pickRotated(veggies, pIdx * 2 + v, 2);
      var sFat = pickRotated(savoryFats, pIdx + v, 1);
      var combo = dedupeItems([prot].concat(sCarb, sVeg, sFat));
      specs.push({ items: combo, cat: opts.category === 'auto' ? (sCarb.length > 0 ? 'lunch' : 'dinner') : opts.category, style: opts.style, variant: v + pIdx });

      // Light dinner / salad variant without grain when we have veggies + carb
      if (sCarb.length > 0 && veggies.length > 0 && specs.length < 6) {
        var lightCombo = dedupeItems([prot].concat(pickRotated(veggies, pIdx + v + 1, 2), sFat));
        specs.push({ items: lightCombo, cat: opts.category === 'auto' ? 'dinner' : opts.category, style: opts.style === 'auto' ? 'oven' : opts.style, variant: v + pIdx + 1 });
      }
    }

    // 2. Egg breakfast / light dinner subset (never mixes with sweet fruits)
    if (eggs.length > 0) {
      var eggBreadOrCarb = savoryCarbs.filter(function (c) { return c.key === 'bread' || c.key === 'buckwheat' || c.key === 'quinoa'; });
      var eggVeggies = pickRotated(veggies, v, 2);
      var eggFats = pickRotated(savoryFats, v, 1);
      var eggSavory = dedupeItems(eggs.concat(pickRotated(eggBreadOrCarb, v, 1), eggVeggies, eggFats));
      if (eggSavory.length >= 2 || items.length === 1) {
        specs.push({ items: eggSavory, cat: opts.category === 'auto' ? 'breakfast' : opts.category, style: opts.style === 'auto' ? 'pan' : opts.style, variant: v });
      }
    }

    // 3. Sweet breakfast / fruit subsets (dairy + oats + fruits + sweet fats — zero meat/fish)
    var hasSweetBase = sweetDairy.length > 0 || sweetCarbs.length > 0 || fruits.length > 0;
    if (hasSweetBase) {
      var swDairy = pickRotated(sweetDairy, v, 2);
      var swCarb = pickRotated(sweetCarbs, v, 1);
      var swFruit = pickRotated(fruits, v, 2);
      var swFat = pickRotated(sweetFats, v, 1);
      var sweetCombo1 = dedupeItems(swDairy.concat(swCarb, swFruit, swFat));
      if (sweetCombo1.length > 0) {
        specs.push({
          items: sweetCombo1,
          cat: opts.category === 'auto' ? (swDairy.length === 0 && swCarb.length === 0 ? 'fruit' : 'breakfast') : opts.category,
          style: opts.style,
          variant: v
        });
      }

      // Pure fresh fruit bowl option when 2+ fruits are selected
      if (fruits.length >= 2) {
        specs.push({
          items: pickRotated(fruits, v, 3),
          cat: opts.category === 'auto' ? 'fruit' : opts.category,
          style: 'raw',
          variant: v
        });
      }

      // Alternative sweet or syrniki combination
      var curdItems = items.filter(function (i) { return i.key === 'cottage_cheese' || i.key === 'soft_curd'; });
      if (eggs.length > 0 && curdItems.length > 0) {
        var syrFlour = sweetCarbs.filter(function (c) { return c.key === 'rice_flour' || c.key === 'oats'; }).slice(0, 1);
        var syrCombo = dedupeItems(curdItems.slice(0, 1).concat(eggs, syrFlour, pickRotated(fruits, v, 1)));
        specs.push({
          items: syrCombo,
          cat: opts.category === 'auto' ? 'breakfast' : opts.category,
          style: opts.style === 'auto' ? 'pan' : opts.style,
          variant: v
        });
      }
      if (eggs.length > 0 && sweetCarbs.some(function (c) { return c.key === 'oats'; })) {
        var oatsItem = sweetCarbs.filter(function (c) { return c.key === 'oats'; });
        var pancakeCombo = dedupeItems(oatsItem.concat(eggs, pickRotated(sweetDairy, 0, 1), pickRotated(fruits, v, 1)));
        specs.push({
          items: pancakeCombo,
          cat: opts.category === 'auto' ? 'breakfast' : opts.category,
          style: opts.style === 'auto' ? 'pan' : opts.style,
          variant: v
        });
      } else if (swDairy.length > 0 && fruits.length > 0) {
        var fruitDairyCombo = dedupeItems(pickRotated(sweetDairy, v + 1, 1).concat(pickRotated(fruits, v + 1, 1), pickRotated(sweetFats, v + 1, 1)));
        specs.push({
          items: fruitDairyCombo,
          cat: opts.category === 'auto' ? 'breakfast' : opts.category,
          style: 'raw',
          variant: v + 1
        });
      }
    }

    // 4. Plant/veggie-only fallback when user picked only carbs/veggies/fats
    if (specs.length === 0) {
      var baseVegCarb = dedupeItems(pickRotated(savoryCarbs, v, 1).concat(pickRotated(veggies, v, 3), pickRotated(savoryFats, v, 1)));
      if (baseVegCarb.length > 0) {
        specs.push({ items: baseVegCarb, cat: opts.category, style: opts.style, variant: v });
      }
      if (specs.length === 0) {
        specs.push({ items: items.slice(0, 5), cat: opts.category, style: opts.style, variant: v });
      }
    }

    // 5. If user selected few items and we only produced 1 spec, add style variations so user still gets choices
    if (specs.length === 1 && opts.style === 'auto') {
      var baseSpec = specs[0];
      var canCook = baseSpec.items.some(function (i) {
        return i.cookGroup === 'protein_pan' || i.cookGroup === 'protein_bake' || i.cookGroup === 'veg_cook';
      });
      if (canCook) {
        specs.push({ items: baseSpec.items, cat: baseSpec.cat, style: 'oven', variant: v + 1 });
        specs.push({ items: baseSpec.items, cat: baseSpec.cat, style: 'bowl', variant: v + 2 });
      }
    }

    return specs;
  }

  function normalizeExcluded(list) {
    if (!Array.isArray(list) || list.length === 0) return [];
    return list.map(function (item) {
      var s = normalizeText(item);
      if (s.length >= 4 && /[аяыиуюеоьй]$/.test(s)) {
        return s.slice(0, -1);
      }
      return s;
    }).filter(Boolean);
  }

  function isItemExcluded(item, excluded) {
    if (!excluded || excluded.length === 0 || !item) return false;
    var fields = [item.name].concat(item.aliases || []).map(normalizeText);
    return excluded.some(function (term) {
      if (term === 'рыб' && item.proteinType === 'fish') return true;
      if (term === 'творог' && item.subType === 'sweet_dairy' && fields.some(function (f) { return f.indexOf('творог') !== -1 || f.indexOf('творож') !== -1; })) return true;
      return fields.some(function (f) { return f.indexOf(term) !== -1; });
    });
  }

  function isExistingRecipeExcluded(recipe, excluded) {
    if (!excluded || excluded.length === 0 || !recipe) return false;
    var title = normalizeText(recipe.title);
    var ings = (recipe.ingredients || []).map(function (ing) { return normalizeText(ing.name); });
    return excluded.some(function (term) {
      if (term === 'рыб' && recipe.proteinType === 'fish') return true;
      if (title.indexOf(term) !== -1) return true;
      return ings.some(function (n) { return n.indexOf(term) !== -1; });
    });
  }

  function generateRecipeOptions(rawInput, options) {
    var opts = Object.assign({ category: 'auto', style: 'auto', variant: 0 }, options || {});
    var excluded = normalizeExcluded(opts.excludedIngredients);
    var items = parseUserIngredients(rawInput).filter(function (it) {
      return !isItemExcluded(it, excluded);
    });
    if (items.length === 0) {
      return { options: [], parsedItems: [] };
    }

    var specs = buildCandidateSubsets(items, opts);
    var seenKeys = {};
    var results = [];

    specs.forEach(function (spec) {
      if (!spec.items || spec.items.length === 0) return;
      var built = buildRecipeFromItems(spec.items, {
        category: spec.cat || opts.category,
        style: spec.style || opts.style,
        variant: spec.variant
      });
      if (!built) return;
      var sig = built.recipe.title + '|' + spec.items.map(function (i) { return i.key; }).sort().join(',');
      if (seenKeys[sig]) return;
      seenKeys[sig] = true;
      results.push({
        id: built.recipe.id,
        recipe: built.recipe,
        usedNames: built.usedNames,
        totalSelected: items.length,
        missingPillars: built.missingPillars
      });
    });

    if (opts.category && opts.category !== 'auto') {
      var matchingCat = results.filter(function (o) { return o.recipe.category === opts.category; });
      if (matchingCat.length > 0) {
        results = matchingCat;
      }
    } else if (results.length > 5) {
      // Balance categories in top 5 so mixed baskets always offer both savory and sweet/breakfast choices
      var buckets = { lunch: [], dinner: [], breakfast: [], fruit: [] };
      results.forEach(function (r) {
        var b = buckets[r.recipe.category] || buckets.lunch;
        b.push(r);
      });
      var diversified = [];
      var order = ['lunch', 'breakfast', 'dinner', 'fruit'];
      var round = 0;
      while (diversified.length < 5 && round < 5) {
        order.forEach(function (catKey) {
          if (diversified.length < 5 && buckets[catKey][round]) {
            diversified.push(buckets[catKey][round]);
          }
        });
        round += 1;
      }
      results = diversified;
    }

    return {
      options: results.slice(0, 5),
      parsedItems: items
    };
  }

  function findMatchingExistingRecipes(parsedItems, allRecipes, excludedIngredients) {
    if (!parsedItems || parsedItems.length === 0 || !allRecipes) return [];
    var minHits = parsedItems.length <= 2 ? 1 : 2;
    var excluded = normalizeExcluded(excludedIngredients);

    var scored = [];
    allRecipes.forEach(function (r) {
      if (isExistingRecipeExcluded(r, excluded)) return;
      var ingNames = (r.ingredients || []).map(function (ing) { return normalizeText(ing.name); });
      var matched = [];
      parsedItems.forEach(function (item) {
        var terms = [item.name].concat(item.aliases || []).map(normalizeText);
        var hit = ingNames.some(function (rIng) {
          return terms.some(function (t) {
            return t && (rIng.indexOf(t) !== -1 || t.indexOf(rIng) !== -1);
          });
        });
        if (hit) matched.push(item.name);
      });

      if (matched.length >= minHits) {
        scored.push({
          recipe: r,
          matchCount: matched.length,
          matchedNames: matched,
          score: matched.length / parsedItems.length + matched.length / Math.max(1, ingNames.length)
        });
      }
    });

    scored.sort(function (a, b) {
      if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
      return b.score - a.score;
    });

    return scored.slice(0, 3);
  }

  // Russian morphological forms for readable live recipe adaptation
  var RU_FORMS = {
    chicken: {
      nom: 'курица', gen: 'курицы', acc: 'курицу', ins: 'курицей',
      phrases: [['куриным филе', 'ins'], ['куриного филе', 'gen'], ['куриной грудки', 'gen'], ['куриной грудкой', 'ins'], ['куриную грудку', 'acc'], ['куриная грудка', 'nom'], ['куриное филе', 'nomacc'], ['филе курицы', 'nomacc'], ['курица', 'nom'], ['курицы', 'gen'], ['курицу', 'acc'], ['курицей', 'ins']]
    },
    turkey: {
      nom: 'индейка', gen: 'индейки', acc: 'индейку', ins: 'индейкой',
      phrases: [['филе индейки', 'nomacc'], ['грудки индейки', 'gen'], ['грудку индейки', 'acc'], ['грудкой индейки', 'ins'], ['грудка индейки', 'nom'], ['индейка', 'nom'], ['индейки', 'gen'], ['индейку', 'acc'], ['индейкой', 'ins']]
    },
    beef: {
      nom: 'говядина', gen: 'говядины', acc: 'говядину', ins: 'говядиной',
      phrases: [['говядина нежирная', 'nom'], ['нежирную говядину', 'acc'], ['нежирной говядины', 'gen'], ['нежирной говядиной', 'ins'], ['говядина', 'nom'], ['говядины', 'gen'], ['говядину', 'acc'], ['говядиной', 'ins']]
    },
    salmon_steak: {
      nom: 'стейк семги', gen: 'стейка семги', acc: 'стейк семги', ins: 'стейком семги',
      phrases: [['стейком семги', 'ins'], ['стейка семги', 'gen'], ['стейк семги', 'nomacc'], ['семгой', 'ins'], ['семги', 'gen'], ['семгу', 'acc'], ['семга', 'nom'], ['стейком лосося', 'ins'], ['стейка лосося', 'gen'], ['стейк лосося', 'nomacc'], ['лососем', 'ins'], ['лосося', 'gen'], ['лосось', 'nomacc']]
    },
    tuna_steak: {
      nom: 'стейк тунца', gen: 'стейка тунца', acc: 'стейк тунца', ins: 'стейком тунца',
      phrases: [['стейком тунца', 'ins'], ['стейка тунца', 'gen'], ['стейк тунца', 'nomacc'], ['тунцом', 'ins'], ['тунца', 'gen'], ['тунец', 'nomacc']]
    },
    pink_salmon: {
      nom: 'горбуша', gen: 'горбуши', acc: 'горбушу', ins: 'горбушей',
      phrases: [['филе горбуши', 'nomacc'], ['горбуши', 'gen'], ['горбушу', 'acc'], ['горбушей', 'ins'], ['горбуша', 'nom']]
    },
    mackerel: {
      nom: 'скумбрия', gen: 'скумбрии', acc: 'скумбрию', ins: 'скумбрией',
      phrases: [['филе скумбрии', 'nomacc'], ['скумбрии', 'gen'], ['скумбрию', 'acc'], ['скумбрией', 'ins'], ['скумбрия', 'nom']]
    },
    white_fish: {
      nom: 'минтай', gen: 'минтая', acc: 'минтая', ins: 'минтаем',
      phrases: [['филе минтая или хека', 'nomacc'], ['минтая или хека', 'gen'], ['минтаем или хеком', 'ins'], ['минтай или хек', 'nomacc'], ['минтаем', 'ins'], ['минтая', 'gen'], ['минтай', 'nom'], ['хека', 'gen'], ['хеком', 'ins'], ['хек', 'nom'], ['треской', 'ins'], ['трески', 'gen'], ['треску', 'acc'], ['треска', 'nom']]
    },
    tuna: {
      nom: 'тунец', gen: 'тунца', acc: 'тунца', ins: 'тунцом',
      phrases: [['тунец в собственном соку', 'nom'], ['консервированный тунец', 'nomacc'], ['тунцом', 'ins'], ['тунца', 'gen'], ['тунец', 'nom']]
    },
    egg: {
      nom: 'яйцо', gen: 'яйца', acc: 'яйцо', ins: 'яйцом',
      phrases: [['куриные яйца', 'nomacc'], ['куриное яйцо', 'nomacc'], ['яйцо куриное', 'nomacc'], ['яйцами', 'ins'], ['яйцом', 'ins'], ['яиц', 'gen'], ['яйца', 'gen'], ['яйцо', 'nomacc']]
    },
    cottage_cheese: {
      nom: 'творог', gen: 'творога', acc: 'творог', ins: 'творогом',
      phrases: [['творог 5%', 'nomacc'], ['творогом', 'ins'], ['творога', 'gen'], ['творог', 'nomacc']]
    },
    soft_curd: {
      nom: 'мягкий творог', gen: 'мягкого творога', acc: 'мягкий творог', ins: 'мягким творогом',
      phrases: [['мягким творогом', 'ins'], ['мягкого творога', 'gen'], ['мягкий творог', 'nomacc']]
    },
    tofu: {
      nom: 'тофу', gen: 'тофу', acc: 'тофу', ins: 'тофу',
      phrases: [['сыр тофу', 'nomacc'], ['тофу', 'nomacc']]
    },
    buckwheat: {
      nom: 'гречка', gen: 'гречки', acc: 'гречку', ins: 'гречкой',
      phrases: [['гречкой', 'ins'], ['гречки', 'gen'], ['гречку', 'acc'], ['гречка', 'nom']]
    },
    oats: {
      nom: 'овсянка', gen: 'овсянки', acc: 'овсянку', ins: 'овсянкой',
      phrases: [['овсяных хлопьев', 'gen'], ['овсяными хлопьями', 'ins'], ['овсяные хлопья', 'nomacc'], ['овсянкой', 'ins'], ['овсянки', 'gen'], ['овсянку', 'acc'], ['овсянка', 'nom']]
    },
    brown_rice: {
      nom: 'бурый рис', gen: 'бурого риса', acc: 'бурый рис', ins: 'бурым рисом',
      phrases: [['бурый рис отварной', 'nomacc'], ['бурым рисом', 'ins'], ['бурого риса', 'gen'], ['бурый рис', 'nomacc']]
    },
    quinoa: {
      nom: 'киноа', gen: 'киноа', acc: 'киноа', ins: 'киноа',
      phrases: [['киноа', 'nomacc']]
    },
    bulgur: {
      nom: 'булгур', gen: 'булгура', acc: 'булгур', ins: 'булгуром',
      phrases: [['булгуром', 'ins'], ['булгура', 'gen'], ['булгур', 'nomacc']]
    },
    pasta: {
      nom: 'цельнозерновая паста', gen: 'цельнозерновой пасты', acc: 'цельнозерновую пасту', ins: 'цельнозерновой пастой',
      phrases: [['цельнозерновой пастой', 'ins'], ['цельнозерновой пасты', 'gen'], ['цельнозерновую пасту', 'acc'], ['цельнозерновая паста', 'nom'], ['паста цельнозерновая', 'nom'], ['пастой', 'ins'], ['пасты', 'gen'], ['пасту', 'acc'], ['паста', 'nom']]
    },
    bread: {
      nom: 'цельнозерновой хлеб', gen: 'цельнозернового хлеба', acc: 'цельнозерновой хлеб', ins: 'цельнозерновым хлебом',
      phrases: [['цельнозерновым хлебом', 'ins'], ['цельнозернового хлеба', 'gen'], ['цельнозерновой хлеб', 'nomacc'], ['цельнозерновым хлебцем', 'ins'], ['хлеб цельнозерновой', 'nomacc']]
    },
    sweet_potato: {
      nom: 'батат', gen: 'батата', acc: 'батат', ins: 'бататом',
      phrases: [['бататом', 'ins'], ['батата', 'gen'], ['батат', 'nomacc']]
    },
    potato: {
      nom: 'картофель', gen: 'картофеля', acc: 'картофель', ins: 'картофелем',
      phrases: [['картофелем', 'ins'], ['картофеля', 'gen'], ['картофель', 'nomacc'], ['картошкой', 'ins'], ['картошки', 'gen'], ['картошку', 'acc'], ['картошка', 'nom']]
    },
    radish: {
      nom: 'редис', gen: 'редиса', acc: 'редис', ins: 'редисом',
      phrases: [['редисом', 'ins'], ['редиса', 'gen'], ['редис', 'nomacc'], ['редиской', 'ins'], ['редиски', 'gen'], ['редиску', 'acc'], ['редиска', 'nom']]
    },
    chickpeas: {
      nom: 'нут', gen: 'нута', acc: 'нут', ins: 'нутом',
      phrases: [['отварным нутом', 'ins'], ['отварного нута', 'gen'], ['отварной нут', 'nomacc'], ['нут отварной', 'nomacc'], ['нутом', 'ins'], ['нута', 'gen'], ['нут', 'nomacc']]
    },
    lentils: {
      nom: 'чечевица', gen: 'чечевицы', acc: 'чечевицу', ins: 'чечевицей',
      phrases: [['красная чечевица', 'nom'], ['красной чечевицы', 'gen'], ['красную чечевицу', 'acc'], ['красной чечевицей', 'ins'], ['чечевицей', 'ins'], ['чечевицы', 'gen'], ['чечевицу', 'acc'], ['чечевица', 'nom']]
    },
    beans: {
      nom: 'фасоль', gen: 'фасоли', acc: 'фасоль', ins: 'фасолью',
      phrases: [['отварная фасоль', 'nomacc'], ['фасолью', 'ins'], ['фасоли', 'gen'], ['фасоль', 'nomacc']]
    },
    rice_flour: {
      nom: 'рисовая мука', gen: 'рисовой муки', acc: 'рисовую муку', ins: 'рисовой мукой',
      phrases: [['рисовой мукой', 'ins'], ['рисовой муке', 'ins'], ['рисовой муки', 'gen'], ['рисовую муку', 'acc'], ['рисовая мука', 'nom']]
    },
    cauliflower: { nom: 'цветная капуста', gen: 'цветной капусты', acc: 'цветную капусту', ins: 'цветной капустой', phrases: [['цветной капустой', 'ins'], ['цветной капусты', 'gen'], ['цветную капусту', 'acc'], ['цветная капуста', 'nom']] },
    zucchini: { nom: 'кабачок', gen: 'кабачка', acc: 'кабачок', ins: 'кабачком', phrases: [['кабачками', 'ins'], ['кабачком', 'ins'], ['кабачков', 'gen'], ['кабачка', 'gen'], ['кабачки', 'nomacc'], ['кабачок', 'nomacc']] },
    eggplant: { nom: 'баклажан', gen: 'баклажана', acc: 'баклажан', ins: 'баклажаном', phrases: [['баклажанами', 'ins'], ['баклажаном', 'ins'], ['баклажанов', 'gen'], ['баклажана', 'gen'], ['баклажаны', 'nomacc'], ['баклажан', 'nomacc']] },
    cucumber: { nom: 'огурец', gen: 'огурца', acc: 'огурец', ins: 'огурцом', phrases: [['огурцами', 'ins'], ['огурцом', 'ins'], ['огурцов', 'gen'], ['огурца', 'gen'], ['огурцы', 'nomacc'], ['огурец', 'nomacc']] },
    tomato: { nom: 'томаты', gen: 'томатов', acc: 'томаты', ins: 'томатами', phrases: [['томаты в собственном соку', 'nomacc'], ['томаты черри', 'nomacc'], ['томатами черри', 'ins'], ['томатов черри', 'gen'], ['томатами', 'ins'], ['томатов', 'gen'], ['томаты', 'nomacc'], ['помидорами', 'ins'], ['помидоров', 'gen'], ['помидоры', 'nomacc']] },
    bell_pepper: { nom: 'болгарский перец', gen: 'болгарского перца', acc: 'болгарский перец', ins: 'болгарским перцем', phrases: [['болгарским перцем', 'ins'], ['болгарского перца', 'gen'], ['болгарский перец', 'nomacc'], ['перец болгарский', 'nomacc']] },
    spinach: { nom: 'шпинат', gen: 'шпината', acc: 'шпинат', ins: 'шпинатом', phrases: [['шпинатом', 'ins'], ['шпината', 'gen'], ['шпинат', 'nomacc']] },
    lettuce: { nom: 'салат', gen: 'салата', acc: 'салат', ins: 'салатом', phrases: [['салат листовой', 'nomacc'], ['листьями салата', 'ins'], ['листья салата', 'nomacc'], ['рукколой', 'ins'], ['рукколы', 'gen'], ['руккола', 'nom']] },
    cabbage: { nom: 'капуста', gen: 'капусты', acc: 'капусту', ins: 'капустой', phrases: [['капуста свежая', 'nom'], ['свежей капустой', 'ins'], ['капустой', 'ins'], ['капусты', 'gen'], ['капусту', 'acc'], ['капуста', 'nom']] },
    carrot: { nom: 'морковь', gen: 'моркови', acc: 'морковь', ins: 'морковью', phrases: [['морковью', 'ins'], ['моркови', 'gen'], ['морковь', 'nomacc']] },
    onion: { nom: 'лук', gen: 'лука', acc: 'лук', ins: 'луком', phrases: [['лук репчатый', 'nomacc'], ['луком', 'ins'], ['лука', 'gen'], ['лук', 'nomacc']] },
    mushrooms: { nom: 'шампиньоны', gen: 'шампиньонов', acc: 'шампиньоны', ins: 'шампиньонами', phrases: [['шампиньонами', 'ins'], ['шампиньонов', 'gen'], ['шампиньоны', 'nomacc']] },
    green_beans: { nom: 'стручковая фасоль', gen: 'стручковой фасоли', acc: 'стручковую фасоль', ins: 'стручковой фасолью', phrases: [['стручковой фасолью', 'ins'], ['стручковой фасоли', 'gen'], ['стручковую фасоль', 'acc'], ['стручковая фасоль', 'nom']] },
    pumpkin: { nom: 'тыква', gen: 'тыквы', acc: 'тыкву', ins: 'тыквой', phrases: [['тыквой', 'ins'], ['тыквы', 'gen'], ['тыкву', 'acc'], ['тыква', 'nom']] },
    beet: { nom: 'свекла', gen: 'свеклы', acc: 'свеклу', ins: 'свеклой', phrases: [['свеклой', 'ins'], ['свеклы', 'gen'], ['свеклу', 'acc'], ['свекла', 'nom']] },
    berries: { nom: 'ягоды', gen: 'ягод', acc: 'ягоды', ins: 'ягодами', phrases: [['свежими ягодами', 'ins'], ['ягодами', 'ins'], ['ягод', 'gen'], ['ягоды', 'nomacc']] },
    banana: { nom: 'банан', gen: 'банана', acc: 'банан', ins: 'бананом', phrases: [['бананом', 'ins'], ['банана', 'gen'], ['бананы', 'nomacc'], ['банан', 'nomacc']] },
    apple: { nom: 'яблоко', gen: 'яблока', acc: 'яблоко', ins: 'яблоком', phrases: [['яблоками', 'ins'], ['яблоком', 'ins'], ['яблока', 'gen'], ['яблоки', 'nomacc'], ['яблоко', 'nomacc']] },
    pear: { nom: 'груша', gen: 'груши', acc: 'грушу', ins: 'грушей', phrases: [['грушей', 'ins'], ['груши', 'gen'], ['грушу', 'acc'], ['груша', 'nom']] },
    kiwi: { nom: 'киви', gen: 'киви', acc: 'киви', ins: 'киви', phrases: [['киви', 'nomacc']] },
    olive_oil: { nom: 'оливковое масло', gen: 'оливкового масла', acc: 'оливковое масло', ins: 'оливковым маслом', phrases: [['оливковым маслом', 'ins'], ['оливкового масла', 'gen'], ['оливковое масло', 'nomacc']] },
    nuts: { nom: 'орехи', gen: 'орехов', acc: 'орехи', ins: 'орехами', phrases: [['грецкие орехи или миндаль', 'nomacc'], ['грецкими орехами', 'ins'], ['грецких орехов', 'gen'], ['грецкие орехи', 'nomacc'], ['миндалем', 'ins'], ['миндаля', 'gen'], ['миндаль', 'nomacc'], ['орехами', 'ins'], ['орехов', 'gen'], ['орехи', 'nomacc']] },
    chia: { nom: 'семена чиа', gen: 'семян чиа', acc: 'семена чиа', ins: 'семенами чиа', phrases: [['семенами чиа', 'ins'], ['семян чиа', 'gen'], ['семена чиа', 'nomacc'], ['чиа', 'nomacc']] },
    hummus: { nom: 'хумус', gen: 'хумуса', acc: 'хумус', ins: 'хумусом', phrases: [['хумусом', 'ins'], ['хумуса', 'gen'], ['хумус', 'nomacc']] },
    light_cheese: { nom: 'легкий сыр', gen: 'легкого сыра', acc: 'легкий сыр', ins: 'легким сыром', phrases: [['легким сыром', 'ins'], ['легкого сыра', 'gen'], ['легкий сыр', 'nomacc'], ['сыр легкий', 'nomacc'], ['сыром', 'ins'], ['сыра', 'gen'], ['сыр', 'nomacc']] },
    feta: { nom: 'фета', gen: 'феты', acc: 'фету', ins: 'фетой', phrases: [['сыром фета', 'ins'], ['сыра фета', 'gen'], ['сыр фета', 'nomacc'], ['фетой', 'ins'], ['феты', 'gen'], ['фету', 'acc'], ['фета', 'nom']] },
    greek_yogurt: { nom: 'греческий йогурт', gen: 'греческого йогурта', acc: 'греческий йогурт', ins: 'греческим йогуртом', phrases: [['греческим йогуртом', 'ins'], ['греческого йогурта', 'gen'], ['греческий йогурт', 'nomacc'], ['йогурт греческий', 'nomacc'], ['йогуртом', 'ins'], ['йогурта', 'gen'], ['йогурт', 'nomacc']] },
    millet: { nom: 'пшено', gen: 'пшена', acc: 'пшено', ins: 'пшеном', phrases: [['пшеном', 'ins'], ['пшена', 'gen'], ['пшено', 'nomacc']] },
    lavash: { nom: 'цельнозерновой лаваш', gen: 'цельнозернового лаваша', acc: 'цельнозерновой лаваш', ins: 'цельнозерновым лавашом', phrases: [['цельнозерновым лавашом', 'ins'], ['цельнозернового лаваша', 'gen'], ['цельнозерновой лаваш', 'nomacc'], ['лаваш цельнозерновой', 'nomacc'], ['лавашом', 'ins'], ['лаваша', 'gen'], ['лаваш', 'nomacc']] },
    pickle: { nom: 'соленый огурец', gen: 'соленого огурца', acc: 'соленый огурец', ins: 'соленым огурцом', phrases: [['огурец соленый', 'nomacc'], ['соленым огурцом', 'ins'], ['соленого огурца', 'gen'], ['соленый огурец', 'nomacc']] },
    milk: { nom: 'молоко', gen: 'молока', acc: 'молоко', ins: 'молоком', phrases: [['молоком', 'ins'], ['молока', 'gen'], ['молоко', 'nomacc']] },
    horse_meat: { nom: 'конина', gen: 'конины', acc: 'конину', ins: 'кониной', phrases: [['конина нежирная', 'nom'], ['нежирную конину', 'acc'], ['кониной', 'ins'], ['конины', 'gen'], ['конину', 'acc'], ['конина', 'nom']] },
    veal_ribs: { nom: 'ребра телятины', gen: 'ребер телятины', acc: 'ребра телятины', ins: 'ребрами телятины', phrases: [['ребрами телятины', 'ins'], ['ребер телятины', 'gen'], ['ребра телятины', 'nomacc']] },
    duck_breast: { nom: 'филе утиной грудки', gen: 'филе утиной грудки', acc: 'филе утиной грудки', ins: 'филе утиной грудки', phrases: [['филе утиной грудки без кожи', 'nomacc'], ['филе утиной грудки', 'nomacc'], ['утиной грудки', 'gen'], ['утиной грудкой', 'ins'], ['филе утки', 'nomacc'], ['утку', 'acc'], ['утки', 'gen'], ['уткой', 'ins']] }
  };

  var SUBSTITUTION_GROUPS = {
    turkey: ['chicken', 'duck_breast', 'beef', 'horse_meat', 'tuna_steak', 'salmon_steak', 'pink_salmon', 'white_fish'],
    chicken: ['turkey', 'duck_breast', 'beef', 'horse_meat', 'tuna_steak', 'salmon_steak', 'pink_salmon', 'white_fish'],
    beef: ['horse_meat', 'chicken', 'turkey', 'duck_breast', 'tuna_steak', 'salmon_steak', 'pink_salmon', 'white_fish'],
    horse_meat: ['beef', 'chicken', 'turkey', 'duck_breast', 'tuna_steak', 'salmon_steak', 'pink_salmon', 'white_fish'],
    veal_ribs: ['beef', 'horse_meat', 'chicken', 'turkey', 'duck_breast'],
    duck_breast: ['chicken', 'turkey', 'beef', 'horse_meat', 'tuna_steak', 'salmon_steak', 'pink_salmon', 'white_fish'],
    salmon_steak: ['tuna_steak', 'pink_salmon', 'mackerel', 'white_fish', 'chicken', 'turkey', 'beef'],
    tuna_steak: ['salmon_steak', 'pink_salmon', 'mackerel', 'white_fish', 'chicken', 'turkey', 'beef'],
    pink_salmon: ['tuna_steak', 'salmon_steak', 'mackerel', 'white_fish', 'chicken', 'turkey', 'tuna'],
    mackerel: ['tuna_steak', 'salmon_steak', 'pink_salmon', 'white_fish', 'chicken', 'turkey', 'beef'],
    white_fish: ['tuna_steak', 'salmon_steak', 'pink_salmon', 'mackerel', 'chicken', 'turkey', 'tuna'],
    tuna: ['chicken', 'turkey', 'pink_salmon', 'white_fish', 'egg', 'cottage_cheese'],
    tofu: ['chicken', 'turkey', 'white_fish', 'pink_salmon', 'cottage_cheese', 'egg'],
    cottage_cheese: ['soft_curd', 'greek_yogurt', 'light_cheese'],
    soft_curd: ['cottage_cheese', 'greek_yogurt'],
    egg: ['chicken', 'turkey', 'cottage_cheese', 'tuna'],

    buckwheat: ['brown_rice', 'bulgur', 'pasta', 'potato', 'millet', 'lentils'],
    bulgur: ['buckwheat', 'brown_rice', 'pasta', 'potato', 'millet'],
    brown_rice: ['buckwheat', 'bulgur', 'pasta', 'potato', 'millet'],
    quinoa: ['buckwheat', 'brown_rice', 'bulgur', 'millet', 'pasta'],
    pasta: ['buckwheat', 'brown_rice', 'bulgur', 'potato'],
    millet: ['oats', 'buckwheat', 'brown_rice', 'bulgur'],
    sweet_potato: ['potato', 'buckwheat', 'brown_rice', 'pumpkin'],
    potato: ['buckwheat', 'brown_rice', 'bulgur', 'pasta', 'cauliflower'],
    chickpeas: ['beans', 'lentils', 'buckwheat', 'brown_rice'],
    lentils: ['beans', 'buckwheat', 'brown_rice', 'bulgur'],
    beans: ['lentils', 'buckwheat', 'brown_rice', 'bulgur'],
    oats: ['millet', 'buckwheat', 'rice_flour'],
    rice_flour: ['oats'],
    bread: ['lavash', 'oats', 'buckwheat'],
    lavash: ['bread', 'oats'],

    cauliflower: ['cabbage', 'green_beans', 'zucchini', 'pumpkin', 'carrot'],
    zucchini: ['cabbage', 'green_beans', 'cauliflower', 'carrot', 'pumpkin', 'eggplant'],
    eggplant: ['zucchini', 'cabbage', 'bell_pepper', 'mushrooms', 'green_beans'],
    green_beans: ['cabbage', 'cauliflower', 'zucchini', 'carrot', 'bell_pepper'],
    spinach: ['cabbage', 'green_beans', 'lettuce', 'zucchini'],
    mushrooms: ['zucchini', 'cabbage', 'green_beans', 'bell_pepper', 'carrot'],
    pumpkin: ['carrot', 'zucchini', 'cauliflower', 'potato'],
    beet: ['carrot', 'pumpkin', 'cabbage', 'zucchini'],
    carrot: ['cabbage', 'pumpkin', 'zucchini', 'bell_pepper', 'tomato'],
    onion: ['carrot', 'bell_pepper', 'zucchini', 'cabbage'],
    radish: ['cucumber', 'tomato', 'cabbage', 'bell_pepper'],
    cucumber: ['cabbage', 'tomato', 'bell_pepper', 'lettuce'],
    pickle: ['cucumber', 'tomato', 'cabbage'],
    tomato: ['bell_pepper', 'cucumber', 'cabbage', 'lettuce'],
    bell_pepper: ['tomato', 'carrot', 'cucumber', 'cabbage', 'zucchini'],
    lettuce: ['cabbage', 'cucumber', 'tomato'],
    cabbage: ['carrot', 'zucchini', 'green_beans', 'cucumber', 'bell_pepper'],

    berries: ['apple', 'banana', 'pear'],
    banana: ['apple', 'pear'],
    apple: ['pear', 'banana'],
    pear: ['apple', 'banana'],
    kiwi: ['apple', 'pear', 'banana'],

    light_cheese: ['cottage_cheese', 'greek_yogurt'],
    feta: ['light_cheese', 'cottage_cheese'],
    greek_yogurt: ['soft_curd', 'cottage_cheese'],
    milk: ['greek_yogurt'],
    olive_oil: ['nuts'],
    nuts: ['olive_oil'],
    chia: ['nuts'],
    hummus: ['greek_yogurt', 'olive_oil']
  };

  var NON_REPLACEABLE_KEYS = {
    honey: true,
    cocoa: true
  };

  function isCyrillicLetter(ch) {
    return !!ch && /[а-яёА-ЯЁ]/.test(ch);
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function matchSentenceCase(replacement, original) {
    if (!original || !replacement) return replacement;
    var first = original.charAt(0);
    if (first === first.toUpperCase() && first !== first.toLowerCase()) {
      return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }
    return replacement;
  }

  function getFormsForItem(item) {
    if (item && RU_FORMS[item.key]) {
      return RU_FORMS[item.key];
    }
    var low = String((item && item.name) || '').toLowerCase();
    return {
      nom: low,
      gen: low,
      acc: low,
      ins: low,
      phrases: low ? [[low, 'nomacc']] : []
    };
  }

  function formatWithPrepS(nounIns) {
    var s = String(nounIns || '').trim().toLowerCase();
    var needsSo = /^(?:шп|ск|ст|св|см|сл|сн|сп|ср|сх|сц|сч|ш|щ|ль|зд|зн)/.test(s);
    return (needsSo ? 'со ' : 'с ') + nounIns;
  }

  function replacePhraseSafely(text, phrase, replacementForCtx) {
    var lowerText = text.toLowerCase();
    var needle = phrase.toLowerCase();
    var out = '';
    var pos = 0;
    while (pos < text.length) {
      var idx = lowerText.indexOf(needle, pos);
      if (idx === -1) {
        out += text.slice(pos);
        break;
      }
      var before = idx > 0 ? text.charAt(idx - 1) : '';
      var after = idx + needle.length < text.length ? text.charAt(idx + needle.length) : '';
      if (isCyrillicLetter(before) || isCyrillicLetter(after)) {
        out += text.slice(pos, idx + 1);
        pos = idx + 1;
        continue;
      }
      var prefix = text.slice(0, idx);
      var isStart = idx === 0 || /[:(\n]\s*$/.test(prefix);
      var rawSeg = text.slice(idx, idx + needle.length);
      var repl = typeof replacementForCtx === 'function'
        ? replacementForCtx(isStart, rawSeg, prefix)
        : replacementForCtx;
      out += text.slice(pos, idx) + matchSentenceCase(repl, rawSeg);
      pos = idx + needle.length;
    }
    return out;
  }

  function replaceIngredientText(text, oldItem, newItem) {
    var result = String(text || '');
    if (!result || !oldItem || !newItem) return result;
    var oldF = getFormsForItem(oldItem);
    var newF = getFormsForItem(newItem);

    var phrasePairs = (oldF.phrases || []).slice();
    var oldNameLow = String(oldItem.name || '').toLowerCase();
    if (oldNameLow && !phrasePairs.some(function (p) { return p[0] === oldNameLow; })) {
      phrasePairs.push([oldNameLow, 'nomacc']);
    }
    phrasePairs.sort(function (a, b) { return b[0].length - a[0].length; });

    var prepFixRegex = new RegExp('(^|[\\s(])(со|с)\\s+' + escapeRegExp('__PP_INS__'), 'gi');
    var placeholder = '__PP_REPL__';
    var chosenValues = [];

    phrasePairs.forEach(function (pair) {
      var phrase = pair[0];
      var grammarCase = pair[1];
      result = replacePhraseSafely(result, phrase, function (isStart, rawSeg, prefix) {
        var effCase = grammarCase;
        if (effCase === 'nomacc') {
          var trimmedPre = String(prefix || '').replace(/\s+$/, '');
          if (/(?:^|[\s,(])со?$/i.test(trimmedPre)) {
            effCase = 'ins';
          } else if (/(?:^|[\s,(])(?:из|без|от|для|до|после)$/i.test(trimmedPre)) {
            effCase = 'gen';
          } else if (/(?:ый|ий|ой|ая|яя|ое|ее)$/i.test(trimmedPre)) {
            effCase = 'nom';
          }
        }
        var val;
        if (effCase === 'nom') val = newF.nom;
        else if (effCase === 'gen') val = newF.gen;
        else if (effCase === 'acc') val = newF.acc;
        else if (effCase === 'ins') val = newF.ins;
        else val = isStart ? newF.nom : newF.acc;

        var idxToken = chosenValues.length;
        chosenValues.push({ val: matchSentenceCase(val, rawSeg), isIns: effCase === 'ins' });
        return placeholder + idxToken + '_';
      });
    });

    chosenValues.forEach(function (entry, idxToken) {
      var tok = placeholder + idxToken + '_';
      if (entry.isIns) {
        result = result.replace(new RegExp('(^|[\\s(])(со|с)\\s+' + escapeRegExp(tok), 'gi'), function (_, pre, prep) {
          var fixed = formatWithPrepS(entry.val.toLowerCase());
          var cased = prep.charAt(0) === prep.charAt(0).toUpperCase()
            ? fixed.charAt(0).toUpperCase() + fixed.slice(1)
            : fixed;
          return pre + cased.replace(entry.val.toLowerCase(), entry.val);
        });
      }
      result = result.split(tok).join(entry.val);
    });

    result = result.replace(/(^|[\s(])(запеченн)(?:ый|ая)(\s+(?:горбуш|скумбри|куриц|индейк|говядин|треск|рыб))/gi, '$1$2ая$3');
    result = result.replace(/(^|[\s(])(запеченн)(?:ый|ая)(\s+(?:стейк|минта|хек|тун|тоф))/gi, '$1$2ый$3');

    void prepFixRegex;
    return result;
  }

  function findDbEntryByKeyOrName(keyOrName) {
    var k = String(keyOrName || '').trim();
    for (var i = 0; i < INGREDIENT_DB.length; i++) {
      if (INGREDIENT_DB[i].key === k) return Object.assign({}, INGREDIENT_DB[i], { isUnknown: false });
    }
    return matchIngredient(k);
  }

  function getIngredientSubstitutes(ing, excludedIngredients) {
    if (!ing || !ing.name || ing.unit === 'по вкусу' || !(Number(ing.amount) > 0)) {
      return [];
    }
    var normName = normalizeText(ing.name);
    if (normName === 'зелень свежая' || normName === 'зелень') {
      return [];
    }
    var matched = matchIngredient(ing.name);
    if (!matched || matched.isUnknown || NON_REPLACEABLE_KEYS[matched.key]) {
      return [];
    }
    var candidates = SUBSTITUTION_GROUPS[matched.key] || [];
    if (candidates.length === 0) return [];

    var excluded = normalizeExcluded(excludedIngredients);
    var out = [];
    candidates.forEach(function (candKey) {
      if (candKey === matched.key) return;
      var entry = findDbEntryByKeyOrName(candKey);
      if (!entry || entry.isUnknown) return;
      if (isItemExcluded(entry, excluded)) return;
      out.push(entry);
    });
    return out.slice(0, 8);
  }

  function buildSwapCookingTip(oldItem, newItem) {
    if (!oldItem || !newItem || oldItem.key === newItem.key) return null;
    if (newItem.key === 'tuna' && oldItem.key !== 'tuna') {
      return {
        timeDelta: -5,
        tip: '💡 Совет по замене: тунец в собственном соку уже готов — просто слейте жидкость и добавьте его в самом конце без обжаривания.'
      };
    }
    if (newItem.key === 'beef' && oldItem.key !== 'beef') {
      return {
        timeDelta: 10,
        tip: '💡 Совет по замене: нарежьте говядину тонкими полосками поперек волокон и тушите под крышкой на 10–15 минут дольше до мягкости.'
      };
    }
    if (newItem.proteinType === 'fish' && oldItem.proteinType !== 'fish') {
      return {
        timeDelta: -3,
        tip: '💡 Совет по замене: рыба готовится быстрее птицы — достаточно 3–4 минут на сковороде с каждой стороны или 12–15 минут в духовке при 180 °C.'
      };
    }
    if (newItem.proteinType === 'poultry' && oldItem.proteinType === 'fish') {
      return {
        timeDelta: 5,
        tip: '💡 Совет по замене: нарежьте птицу небольшими кусочками и готовьте до полной готовности (12–15 минут на сковороде или 20–25 минут в духовке).'
      };
    }
    if (newItem.key === 'tofu' && oldItem.key !== 'tofu') {
      return {
        timeDelta: -3,
        tip: '💡 Совет по замене: промокните тофу бумажным полотенцем, нарежьте кубиками и обжарьте со специями или каплей соевого соуса по 2–3 минуты с каждой стороны.'
      };
    }
    if (newItem.key === 'oats' && oldItem.key === 'rice_flour') {
      return {
        timeDelta: 0,
        tip: '💡 Совет по замене: измельчите овсяные хлопья в блендере в муку перед замешиванием.'
      };
    }
    if (newItem.key === 'sweet_potato' && oldItem.subType === 'grain') {
      return {
        timeDelta: 5,
        tip: '💡 Совет по замене: нарежьте батат мелкими кубиками — он запечется или сварится за 15–18 минут.'
      };
    }
    return null;
  }

  function substituteIngredientInRecipe(recipe, ingIndex, targetKeyOrName) {
    if (!recipe || !Array.isArray(recipe.ingredients) || !recipe.ingredients[ingIndex]) {
      return recipe;
    }
    var oldIng = recipe.ingredients[ingIndex];
    var oldItem = matchIngredient(oldIng.name);
    var newItem = findDbEntryByKeyOrName(targetKeyOrName);
    if (!oldItem || !newItem || oldItem.key === newItem.key) {
      return recipe;
    }

    var oldAmt = Number(oldIng.amount) || 0;
    var newAmt = oldAmt;
    var newUnit = newItem.unit || oldIng.unit || 'г';

    if ((oldIng.unit || 'г') === newUnit && oldAmt > 0) {
      var oldDensity = oldItem.per100 ? oldItem.per100.kcal : (oldItem.perUnit ? oldItem.perUnit.kcal : 100);
      var newDensity = newItem.per100 ? newItem.per100.kcal : (newItem.perUnit ? newItem.perUnit.kcal : 100);
      var ratio = Math.max(oldDensity, newDensity) / Math.max(1, Math.min(oldDensity, newDensity));
      if (ratio <= 2.2) {
        newAmt = oldAmt;
      } else {
        newAmt = newItem.defaultAmount || 100;
      }
    } else {
      newAmt = newItem.defaultAmount || 100;
    }

    var oldMacros = calcIngredientMacros(oldItem, oldAmt);
    var newMacros = calcIngredientMacros(newItem, newAmt);

    var nextIngredients = recipe.ingredients.map(function (ing, idx) {
      if (idx !== ingIndex) return Object.assign({}, ing);
      return {
        name: newItem.name,
        amount: newAmt,
        unit: newUnit,
        aisle: newItem.aisle || ing.aisle || 'custom'
      };
    });

    var newTitle = replaceIngredientText(recipe.title, oldItem, newItem);
    if (newTitle === recipe.title) {
      var newF = getFormsForItem(newItem);
      var insLow = String(newF.ins || newItem.name).toLowerCase();
      if (newTitle.toLowerCase().indexOf(insLow) === -1) {
        newTitle = newTitle + ' (' + formatWithPrepS(insLow) + ')';
      }
    }
    var newDesc = replaceIngredientText(recipe.description || '', oldItem, newItem);

    var rawSteps = (recipe.steps || []).filter(function (st) {
      return String(st || '').indexOf('💡 Совет по замене:') !== 0;
    });
    var nextSteps = rawSteps.map(function (st) {
      return replaceIngredientText(st, oldItem, newItem);
    });

    var tipInfo = buildSwapCookingTip(oldItem, newItem);
    var nextTime = Math.max(3, Math.min(60, Math.round((Number(recipe.timeMin) || 15) + (tipInfo ? tipInfo.timeDelta : 0))));
    if (tipInfo && tipInfo.tip) {
      nextSteps.push(tipInfo.tip);
    }

    var nextCalories = Math.max(20, Math.round((Number(recipe.calories) || 0) - oldMacros.kcal + newMacros.kcal));
    var nextProtein = Math.max(0, Math.round(((Number(recipe.protein) || 0) - oldMacros.p + newMacros.p) * 10) / 10);
    var nextFat = Math.max(0, Math.round(((Number(recipe.fat) || 0) - oldMacros.f + newMacros.f) * 10) / 10);
    var nextCarbs = Math.max(0, Math.round(((Number(recipe.carbs) || 0) - oldMacros.c + newMacros.c) * 10) / 10);
    var nextFiber = Math.max(0, Math.round(((Number(recipe.fiber) || 0) - oldMacros.fiber + newMacros.fiber) * 10) / 10);

    // Recompute metadata & tags from updated ingredients
    var dbItems = nextIngredients.map(function (ing) {
      return matchIngredient(ing.name);
    });
    var hasFish = dbItems.some(function (i) { return i.proteinType === 'fish'; });
    var hasMeat = dbItems.some(function (i) { return i.proteinType === 'meat'; });
    var hasPoultry = dbItems.some(function (i) { return i.proteinType === 'poultry'; });
    var hasDairy = dbItems.some(function (i) { return i.role === 'dairy' || i.subType === 'sweet_dairy'; });
    var hasEgg = dbItems.some(function (i) { return i.subType === 'egg'; });
    var hasOmega3 = dbItems.some(function (i) { return !!i.isOmega3; });
    var hasVeggies = dbItems.some(function (i) { return i.role === 'veggie' || i.role === 'fruit'; });
    var hasComplexCarbs = dbItems.some(function (i) { return !!i.isComplex; });
    var hasHealthyFats = dbItems.some(function (i) { return !!i.isHealthyFat || i.isOmega3; });

    var proteinType = hasFish ? 'fish'
      : hasMeat ? 'meat'
      : hasPoultry ? 'poultry'
      : (hasDairy || hasEgg) ? 'dairy_egg'
      : 'plant';

    var tags = [];
    if (!hasFish && !hasMeat && !hasPoultry) tags.push('vegetarian');
    if (!hasDairy) tags.push('dairy-free');
    if (hasOmega3) tags.push('omega-3');
    if (nextTime <= 15) tags.push('quick');
    if (nextProtein >= 20) tags.push('high-protein');
    if (hasComplexCarbs) tags.push('complex-carbs');
    if (hasHealthyFats) tags.push('healthy-fats');
    if (nextFiber >= 6) tags.push('high-fiber');

    var prevSubs = Array.isArray(recipe._substitutions) ? recipe._substitutions.slice() : [];
    prevSubs.push({ from: oldIng.name, to: newItem.name });

    return Object.assign({}, recipe, {
      title: newTitle,
      description: newDesc,
      timeMin: nextTime,
      calories: nextCalories,
      protein: nextProtein,
      fat: nextFat,
      carbs: nextCarbs,
      fiber: nextFiber,
      proteinType: proteinType,
      hasVeggies: hasVeggies,
      hasComplexCarbs: hasComplexCarbs,
      hasHealthyFats: hasHealthyFats,
      tags: tags,
      ingredients: nextIngredients,
      steps: nextSteps,
      _substitutions: prevSubs
    });
  }

  var RecipeGenerator = {
    INGREDIENT_DB: INGREDIENT_DB,
    QUICK_INGREDIENTS: QUICK_INGREDIENTS,
    matchIngredient: matchIngredient,
    parseUserIngredients: parseUserIngredients,
    getIngredientSubstitutes: getIngredientSubstitutes,
    substituteIngredientInRecipe: substituteIngredientInRecipe,
    generateRecipe: generateRecipe,
    generateRecipeOptions: generateRecipeOptions,
    findMatchingExistingRecipes: findMatchingExistingRecipes
  };

  PPApp.RecipeGenerator = RecipeGenerator;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RecipeGenerator;
  }
})(typeof window !== 'undefined' ? window : globalThis);
