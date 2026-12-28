import type { Meal, Season } from './logic';

type Diet = 'veg' | 'egg' | 'any';

/** Name, serving, kcal, grams of protein. Typical home portions: close, never exact. */
export const FOODS: [string, string, number, number][] = [
  ['Roti', '1 medium', 110, 3], ['Roti with ghee', '1 medium', 150, 3], ['Plain paratha', '1', 210, 4], ['Aloo paratha', '1', 300, 6], ['Paneer paratha', '1', 330, 11],
  ['Puri', '2', 200, 3], ['Naan', '1', 280, 8], ['Butter naan', '1', 330, 8], ['Kulcha', '1', 260, 7], ['Bhatura', '1', 300, 6],
  ['White rice, cooked', '1 cup', 205, 4], ['Brown rice, cooked', '1 cup', 215, 5], ['Jeera rice', '1 cup', 260, 5], ['Veg pulao', '1 cup', 270, 6], ['Curd rice', '1 bowl', 280, 8],
  ['Veg biryani', '1 plate', 450, 11], ['Chicken biryani', '1 plate', 600, 30], ['Khichdi', '1 bowl', 260, 10], ['Lemon rice', '1 cup', 290, 5],
  ['Dal tadka', '1 bowl', 190, 10], ['Dal makhani', '1 bowl', 320, 13], ['Rajma', '1 bowl', 230, 13], ['Chole', '1 bowl', 270, 12], ['Kadhi pakora', '1 bowl', 260, 8], ['Sambar', '1 bowl', 140, 6], ['Rasam', '1 bowl', 60, 2],
  ['Paneer butter masala', '1 bowl', 420, 16], ['Palak paneer', '1 bowl', 300, 16], ['Matar paneer', '1 bowl', 320, 15], ['Paneer bhurji', '1 bowl', 310, 19], ['Paneer', '100 g', 290, 18],
  ['Aloo gobi', '1 bowl', 170, 4], ['Bhindi masala', '1 bowl', 150, 4], ['Baingan bharta', '1 bowl', 160, 4], ['Mixed veg sabzi', '1 bowl', 150, 4], ['Aloo matar', '1 bowl', 200, 6], ['Soya chunks curry', '1 bowl', 260, 26],
  ['Butter chicken', '1 bowl', 440, 30], ['Chicken curry', '1 bowl', 300, 28], ['Tandoori chicken', '2 pieces', 300, 38], ['Chicken tikka', '6 pieces', 270, 34], ['Grilled chicken breast', '100 g', 165, 31], ['Mutton curry', '1 bowl', 380, 28], ['Fish curry', '1 bowl', 280, 26], ['Fried fish', '1 piece', 220, 20], ['Prawn curry', '1 bowl', 250, 24],
  ['Boiled egg', '1', 78, 6], ['Omelette', '2 eggs', 190, 13], ['Egg bhurji', '2 eggs', 220, 14], ['Egg curry', '2 eggs', 290, 16],
  ['Idli', '2', 120, 4], ['Plain dosa', '1', 170, 4], ['Masala dosa', '1', 350, 7], ['Uttapam', '1', 220, 6], ['Medu vada', '2', 270, 8], ['Upma', '1 bowl', 250, 6], ['Poha', '1 plate', 250, 5], ['Besan chilla', '2', 240, 12], ['Moong dal chilla', '2', 220, 13], ['Dhokla', '4 pieces', 200, 8], ['Thepla', '2', 240, 6],
  ['Oats with milk', '1 bowl', 230, 10], ['Muesli with milk', '1 bowl', 280, 10], ['Corn flakes with milk', '1 bowl', 210, 8], ['Bread', '1 slice', 75, 3], ['Brown bread', '1 slice', 70, 3], ['Peanut butter toast', '1 slice', 170, 7], ['Butter toast', '1 slice', 110, 3], ['Veg sandwich', '1', 250, 8], ['Grilled cheese sandwich', '1', 360, 14], ['Pancakes', '2', 230, 6],
  ['Milk, full cream', '1 glass', 160, 8], ['Milk, toned', '1 glass', 120, 8], ['Curd', '1 bowl', 100, 6], ['Greek yogurt', '1 cup', 130, 17], ['Raita', '1 bowl', 90, 4], ['Buttermilk', '1 glass', 45, 2], ['Sweet lassi', '1 glass', 220, 7], ['Whey protein', '1 scoop', 120, 24],
  ['Tea with milk and sugar', '1 cup', 80, 2], ['Black coffee', '1 cup', 5, 0], ['Coffee with milk', '1 cup', 70, 3], ['Cold coffee', '1 glass', 240, 7], ['Green tea', '1 cup', 2, 0], ['Coconut water', '1 glass', 45, 1], ['Fresh lime soda, sweet', '1 glass', 110, 0], ['Orange juice', '1 glass', 110, 2], ['Cola', '330 ml can', 140, 0],
  ['Banana', '1', 105, 1], ['Apple', '1', 95, 0], ['Mango', '1 cup', 100, 1], ['Orange', '1', 62, 1], ['Guava', '1', 40, 1], ['Papaya', '1 cup', 60, 1], ['Watermelon', '1 cup', 46, 1], ['Grapes', '1 cup', 100, 1], ['Pomegranate', '1 cup', 145, 3], ['Dates', '3', 70, 1],
  ['Almonds', '10', 70, 3], ['Walnuts', '4 halves', 55, 1], ['Peanuts', '30 g', 170, 8], ['Roasted chana', '30 g', 110, 6], ['Makhana, roasted', '1 bowl', 110, 3], ['Sprouts salad', '1 bowl', 120, 9], ['Green salad', '1 bowl', 45, 2], ['Trail mix', '30 g', 140, 4],
  ['Samosa', '1', 260, 4], ['Pakora', '4', 240, 5], ['Kachori', '1', 230, 4], ['Vada pav', '1', 300, 7], ['Pav bhaji', '1 plate', 400, 10], ['Pani puri', '6', 180, 3], ['Bhel puri', '1 plate', 200, 5], ['Aloo tikki', '1', 160, 3], ['Momos, veg', '6', 220, 6], ['Momos, chicken', '6', 280, 14], ['Spring roll', '2', 240, 5], ['Bhujia', '30 g', 170, 4],
  ['Instant noodles', '1 pack', 310, 7], ['Chow mein', '1 plate', 430, 11], ['Fried rice', '1 plate', 420, 10], ['Pasta, red sauce', '1 plate', 380, 12], ['Pasta, white sauce', '1 plate', 520, 15], ['Pizza', '1 slice', 280, 12], ['Veg burger', '1', 380, 11], ['Chicken burger', '1', 480, 24], ['French fries', 'medium', 340, 4], ['Paneer roll', '1', 400, 16], ['Chicken roll', '1', 430, 23],
  ['Gulab jamun', '1', 150, 2], ['Rasgulla', '1', 110, 3], ['Jalebi', '2 pieces', 230, 2], ['Kheer', '1 bowl', 270, 7], ['Gajar halwa', '1 bowl', 300, 6], ['Ladoo', '1', 180, 3], ['Ice cream', '1 scoop', 140, 2], ['Dark chocolate', '2 squares', 110, 2], ['Milk chocolate', '1 bar', 220, 3], ['Biscuits', '3', 140, 2], ['Cake', '1 slice', 320, 4],
];

export type Recipe = {
  name: string; meals: Meal[]; kcal: number; protein: number; minutes: number; diet: Diet;
  seasons?: Season[]; need: string[]; steps: string[];
};

/** One serving each. */
export const RECIPES: Recipe[] = [
  { name: 'Vegetable poha', meals: ['breakfast'], kcal: 290, protein: 7, minutes: 15, diet: 'veg',
    need: ['1 cup thick poha', '1 small onion', '¼ cup peas', '1 tbsp peanuts', '1 tsp oil, mustard seeds, turmeric', 'Lemon, coriander'],
    steps: ['Rinse the poha in a sieve and let it soften for 5 minutes.', 'Fry the peanuts in the oil until golden and set aside.', 'Pop the mustard seeds, then soften the onion and peas with turmeric and salt.', 'Fold in the poha, cover for 2 minutes, then finish with lemon, coriander and the peanuts.'] },
  { name: 'Moong dal chilla with curd', meals: ['breakfast', 'dinner'], kcal: 320, protein: 20, minutes: 20, diet: 'veg',
    need: ['½ cup split moong dal, soaked 3 hours', 'Ginger, green chilli', '1 small onion, chopped', '2 tsp oil', '½ cup curd'],
    steps: ['Blend the drained dal with ginger, chilli, salt and a splash of water to a thick batter.', 'Stir in the onion.', 'Spread a ladle of batter on a hot, lightly oiled pan. Cook 2 to 3 minutes a side.', 'Eat hot with curd.'] },
  { name: 'Banana peanut butter oats', meals: ['breakfast'], kcal: 390, protein: 16, minutes: 8, diet: 'veg',
    need: ['½ cup rolled oats', '1 glass toned milk', '1 banana', '1 tbsp peanut butter', 'Pinch of cinnamon'],
    steps: ['Simmer the oats in the milk for 5 minutes, stirring.', 'Mash in half the banana and the cinnamon.', 'Top with the rest of the banana and the peanut butter.'] },
  { name: 'Overnight mango oats', meals: ['breakfast', 'snack'], kcal: 340, protein: 14, minutes: 5, diet: 'veg', seasons: ['summer', 'monsoon'],
    need: ['½ cup rolled oats', '½ cup milk', '½ cup curd', '½ cup mango', '1 tsp chia seeds'],
    steps: ['Stir the oats, milk, curd and chia together in a jar.', 'Leave it in the fridge overnight.', 'Top with mango in the morning.'] },
  { name: 'Masala egg bhurji and toast', meals: ['breakfast', 'dinner'], kcal: 370, protein: 21, minutes: 12, diet: 'egg',
    need: ['2 eggs', '1 onion', '1 tomato', 'Green chilli, turmeric', '1 tsp butter', '2 slices brown bread'],
    steps: ['Soften the onion and chilli in the butter, then add tomato, turmeric and salt.', 'Pour in the beaten eggs and stir slowly over a low flame until just set.', 'Serve on toast.'] },
  { name: 'Vegetable upma', meals: ['breakfast'], kcal: 280, protein: 8, minutes: 18, diet: 'veg',
    need: ['⅓ cup rava', '½ cup mixed carrot, beans and peas', 'Mustard seeds, curry leaves', '2 tsp oil', '1 cup hot water'],
    steps: ['Dry roast the rava for 4 minutes and set aside.', 'Pop the mustard seeds and curry leaves in the oil, then cook the vegetables until tender.', 'Add the hot water and salt, then pour in the rava while stirring.', 'Cover for 3 minutes and fluff.'] },
  { name: 'Rajma chawal', meals: ['lunch'], kcal: 480, protein: 18, minutes: 45, diet: 'veg',
    need: ['½ cup rajma, soaked overnight', '1 onion, 2 tomatoes', 'Ginger and garlic', 'Cumin, coriander powder, garam masala', '2 tsp oil', '¾ cup cooked rice'],
    steps: ['Pressure cook the rajma with salt until completely soft, about 6 whistles. Never eat rajma undercooked.', 'Brown the onion, then cook ginger, garlic, tomatoes and spices until the oil separates.', 'Add the rajma with its water, mash a few beans and simmer 15 minutes.', 'Serve over rice.'] },
  { name: 'Dal, rice and salad bowl', meals: ['lunch', 'dinner'], kcal: 420, protein: 17, minutes: 30, diet: 'veg',
    need: ['⅓ cup toor or masoor dal', '¾ cup cooked rice', '1 tomato', 'Cumin, garlic, turmeric', '1 tsp ghee', 'Cucumber, onion, lemon'],
    steps: ['Pressure cook the dal with tomato and turmeric.', 'Sizzle cumin and garlic in the ghee and pour over the dal.', 'Serve with rice and a big spoon of chopped salad with lemon.'] },
  { name: 'Paneer tikka wrap', meals: ['lunch', 'dinner'], kcal: 460, protein: 24, minutes: 25, diet: 'veg',
    need: ['100 g paneer', '3 tbsp thick curd', 'Red chilli, cumin, garam masala', '½ capsicum, ½ onion', '1 large roti', 'Mint chutney'],
    steps: ['Coat the paneer and vegetables in curd, spices and salt for 10 minutes.', 'Char them in a hot pan, turning, for 8 minutes.', 'Roll up in the roti with mint chutney.'] },
  { name: 'Chicken and rice power bowl', meals: ['lunch', 'dinner'], kcal: 510, protein: 42, minutes: 25, diet: 'any',
    need: ['150 g chicken breast', '¾ cup cooked rice', '2 tbsp curd', 'Garlic, paprika, cumin', '1 cup mixed vegetables', '2 tsp oil'],
    steps: ['Coat the chicken in curd, garlic, spices and salt.', 'Cook in a hot pan for 6 to 7 minutes a side until there is no pink inside.', 'Toss the vegetables in the same pan for 3 minutes.', 'Slice the chicken over rice with the vegetables.'] },
  { name: 'Home-style chicken curry with roti', meals: ['lunch', 'dinner'], kcal: 520, protein: 38, minutes: 40, diet: 'any',
    need: ['150 g chicken', '1 onion, 1 tomato', 'Ginger and garlic', 'Turmeric, chilli, coriander, garam masala', '2 tsp oil', '2 rotis'],
    steps: ['Brown the onion well, then add ginger and garlic.', 'Cook the tomato and spices until thick.', 'Add the chicken, stir for 5 minutes, then add half a cup of water.', 'Cover and simmer 20 minutes until tender. Serve with roti.'] },
  { name: 'Soya chunk pulao', meals: ['lunch', 'dinner'], kcal: 430, protein: 28, minutes: 30, diet: 'veg',
    need: ['½ cup soya chunks', '⅓ cup rice', '½ cup peas and carrot', 'Whole spices, ginger', '2 tsp oil'],
    steps: ['Boil the soya chunks for 5 minutes, rinse and squeeze out the water.', 'Fry the whole spices and ginger, then the vegetables and soya.', 'Add the rinsed rice and ⅔ cup water with salt.', 'Cook covered until the rice is done, about 15 minutes.'] },
  { name: 'Curd rice with pomegranate', meals: ['lunch', 'dinner'], kcal: 330, protein: 11, minutes: 15, diet: 'veg', seasons: ['summer'],
    need: ['¾ cup cooked rice', '¾ cup curd', 'Mustard seeds, curry leaves, ginger', '1 tsp oil', '2 tbsp pomegranate'],
    steps: ['Mash the rice while warm and let it cool.', 'Stir in the curd and salt.', 'Pop the mustard seeds, curry leaves and ginger in the oil and pour over.', 'Top with pomegranate and eat cool.'] },
  { name: 'Chickpea chaat bowl', meals: ['lunch', 'snack'], kcal: 300, protein: 14, minutes: 10, diet: 'veg', seasons: ['summer', 'spring', 'autumn'],
    need: ['1 cup boiled chickpeas', 'Onion, tomato, cucumber', 'Lemon, chaat masala', 'Coriander, mint'],
    steps: ['Chop the vegetables small.', 'Toss everything with lemon, chaat masala and salt.', 'Rest 5 minutes so the flavours mix.'] },
  { name: 'Warm vegetable khichdi', meals: ['dinner', 'lunch'], kcal: 360, protein: 14, minutes: 25, diet: 'veg', seasons: ['monsoon', 'winter'],
    need: ['¼ cup rice', '¼ cup moong dal', '1 cup mixed vegetables', 'Cumin, turmeric, ginger', '1 tsp ghee'],
    steps: ['Rinse the rice and dal together.', 'Sizzle cumin and ginger in the ghee, then add the vegetables and turmeric.', 'Add the rice, dal, 2 cups of water and salt. Pressure cook 3 whistles.', 'Stir until creamy and serve hot.'] },
  { name: 'Tomato soup and cheese toast', meals: ['dinner', 'snack'], kcal: 310, protein: 13, minutes: 25, diet: 'veg', seasons: ['winter', 'monsoon'],
    need: ['4 tomatoes', '1 small carrot, 2 garlic cloves', '1 tsp butter', '1 slice bread', '1 slice cheese'],
    steps: ['Simmer the tomatoes, carrot and garlic in 1 cup of water until soft.', 'Blend, strain, then simmer with the butter, salt and pepper.', 'Toast the bread with the cheese and serve alongside.'] },
  { name: 'Palak paneer with roti', meals: ['dinner', 'lunch'], kcal: 440, protein: 22, minutes: 30, diet: 'veg', seasons: ['winter', 'autumn', 'spring'],
    need: ['2 cups spinach', '80 g paneer', '1 onion', 'Garlic, ginger, green chilli', 'Cumin, garam masala', '2 tsp oil', '2 rotis'],
    steps: ['Blanch the spinach for 2 minutes, cool in cold water and blend.', 'Brown the onion with garlic, ginger and cumin.', 'Add the spinach and garam masala and simmer 5 minutes.', 'Fold in the paneer and serve with roti.'] },
  { name: 'Lemon garlic fish with vegetables', meals: ['dinner', 'lunch'], kcal: 340, protein: 34, minutes: 20, diet: 'any',
    need: ['150 g fish fillet', '2 garlic cloves', '1 lemon', '1½ cups beans and carrot', '2 tsp oil'],
    steps: ['Season the fish with garlic, lemon, salt and pepper.', 'Steam the vegetables until just tender.', 'Cook the fish 3 to 4 minutes a side until it flakes easily.', 'Serve with the vegetables and more lemon.'] },
  { name: 'Egg curry with rice', meals: ['dinner', 'lunch'], kcal: 460, protein: 20, minutes: 30, diet: 'egg',
    need: ['2 eggs, boiled', '1 onion, 2 tomatoes', 'Ginger and garlic', 'Turmeric, chilli, coriander', '2 tsp oil', '¾ cup cooked rice'],
    steps: ['Lightly fry the peeled eggs until golden and set aside.', 'Brown the onion, then cook the ginger, garlic, tomatoes and spices until thick.', 'Add half a cup of water and simmer 5 minutes.', 'Halve the eggs into the gravy and serve with rice.'] },
  { name: 'Stir-fried noodles with egg', meals: ['dinner'], kcal: 450, protein: 19, minutes: 20, diet: 'egg',
    need: ['60 g dry noodles', '2 cups shredded cabbage, carrot, capsicum', '1 egg', 'Garlic, soy sauce, vinegar', '2 tsp oil'],
    steps: ['Boil the noodles, drain and rinse.', 'Scramble the egg and set aside.', 'Fry the garlic and vegetables over a high flame for 3 minutes.', 'Toss in the noodles, egg, soy and vinegar for a minute.'] },
  { name: 'Roasted makhana', meals: ['snack'], kcal: 130, protein: 4, minutes: 8, diet: 'veg',
    need: ['1½ cups makhana', '1 tsp ghee', 'Black pepper, salt'],
    steps: ['Roast the makhana on a low flame until they snap cleanly, about 6 minutes.', 'Add the ghee, salt and pepper and toss for a minute.'] },
  { name: 'Sprouts bhel', meals: ['snack'], kcal: 180, protein: 11, minutes: 10, diet: 'veg',
    need: ['1 cup moong sprouts, steamed', 'Onion, tomato, coriander', '2 tbsp puffed rice', 'Lemon, chaat masala'],
    steps: ['Mix the sprouts and vegetables with lemon and chaat masala.', 'Add the puffed rice just before eating so it stays crisp.'] },
  { name: 'Banana lassi', meals: ['snack'], kcal: 220, protein: 9, minutes: 5, diet: 'veg', seasons: ['summer', 'spring'],
    need: ['1 cup curd', '1 banana', 'Pinch of cardamom', 'Ice'],
    steps: ['Blend everything until frothy.', 'Drink it cold.'] },
  { name: 'Roasted sweet potato chaat', meals: ['snack'], kcal: 190, protein: 3, minutes: 25, diet: 'veg', seasons: ['winter', 'autumn'],
    need: ['1 medium sweet potato', 'Lemon, chaat masala', 'Black salt, coriander'],
    steps: ['Roast or boil the sweet potato until soft.', 'Peel, cube and toss with lemon and the spices.'] },
];

const fits: Record<Diet, Diet[]> = { veg: ['veg'], egg: ['veg', 'egg'], any: ['veg', 'egg', 'any'] };
/** Roughly how a day's calories are shared out. */
const SHARE: Record<Meal, number> = { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 };

export const mealAt = (hour: number): Meal => (hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : hour < 19 ? 'snack' : 'dinner');

/** Recipes for this meal: right diet, in season, and closest to the calories left first. */
export function recipesFor(meal: Meal, diet: Diet, season: Season, goal: number, left: number): Recipe[] {
  const want = goal ? Math.min(goal * SHARE[meal], Math.max(120, left)) : { breakfast: 330, lunch: 450, snack: 180, dinner: 420 }[meal];
  const off = (r: Recipe) => Math.abs(r.kcal - want) - (r.seasons?.includes(season) ? 80 : 0);
  return RECIPES.filter((r) => r.meals.includes(meal) && fits[diet].includes(r.diet) && (!r.seasons || r.seasons.includes(season))).sort((a, b) => off(a) - off(b));
}
