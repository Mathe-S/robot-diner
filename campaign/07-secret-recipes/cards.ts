/** What is in the cellar. The player's code gets the cards from the kitchen, the rules use them to see where an answer came from. */
export type Card = {
  title: string
  /** When somebody wrote this version. */
  year: number
  /** From the label on the drawer. The card itself doesn't say it when a newer version exists. */
  status: 'current' | 'replaced'
  /** Markdown, with a few sections that start with ##. */
  text: string
}

const card = (title: string, year: number, goesIn: string, make: string, know: string, status: Card['status'] = 'current'): Card => ({
  title, year, status, text: `## What goes in\n${goesIn}\n\n## How to make it\n${make}\n\n## Good to know\n${know}`,
})
const old = (title: string, year: number, goesIn: string, make: string, know: string) => card(title, year, goesIn, make, know, 'replaced')

export const CARDS: Card[] = [
  old('Dumplings', 1962, 'Cabbage and hope.', 'Steam the dumplings for 25 minutes.', 'Written during a thunderstorm.'),
  old('Dumplings', 1987, 'Cabbage, ginger and one raisin.', 'Steam the dumplings for 40 minutes.', 'The raisin was a mistake.'),
  old('Dumplings', 2004, 'Cabbage and ginger.', 'Steam the dumplings for 18 minutes.', 'Nearly there.'),
  card('Dumplings', 2021, 'Cabbage, ginger, leek and a little sesame oil.', 'Fold thirteen pleats. Steam for 12 minutes, then fry one side.', 'Fold them on the counter by the window. The light is better.'),
  old('Apple pie', 1958, 'Apples, lard and patience.', 'Bake the apple pie at 240 degrees.', 'Serve with a fire bucket.'),
  old('Apple pie', 1979, 'Apples and brown sugar.', 'Bake the apple pie at 160 degrees.', 'Still pale after an hour.'),
  old('Apple pie', 2003, 'Apples, butter and cinnamon.', 'Bake the apple pie at 210 degrees.', 'Watch the edges.'),
  card('Apple pie', 2019, 'Sour apples, cold butter and cinnamon.', 'Keep the butter cold. Bake at 190 degrees until the top is golden.', 'Let it stand before you cut it, however hard that is.'),
  old('Onion soup', 1961, 'Onions and water.', 'Cook the onion soup for 10 minutes.', 'We are sorry.'),
  old('Onion soup', 1990, 'Onions, water and thyme.', 'Cook the onion soup for 20 minutes.', 'Better, but not good.'),
  old('Onion soup', 2008, 'Onions, stock and thyme.', 'Cook the onion soup for 90 minutes.', 'Nobody waited.'),
  card('Onion soup', 2022, 'Yellow onions, stock, thyme and old bread.', 'Go slowly, and stir. Cook on a low flame for 45 minutes, until brown.', 'Crying is part of the recipe.'),
  card('Lasagna', 2018, 'Pasta sheets, tomatoes, spinach and too much cheese.', 'Build five layers. Bake at 180 degrees, and leave the door shut.', 'The corner pieces belong to the cook.'),
  card('Curry', 2020, 'Chickpeas, coconut and turmeric.', 'Toast the spices first. Simmer for 20 minutes with the lid off.', 'Turmeric never leaves a white apron.'),
  card('Pancakes', 2017, 'Flour, milk, 3 eggs and a pinch of salt.', 'Let the batter rest. Fry until bubbles appear, then turn once.', 'The first one is always for the cat.'),
  card('Chocolate cake', 2016, 'Dark chocolate, butter, sugar and a little coffee.', 'Melt, stir and fold. Bake at 160 degrees, and take it out while it still trembles.', 'If it sinks in the middle, call it fudge.'),
  card('Sourdough bread', 2023, 'Flour, water, salt and a jar called Gerald.', 'Let it rise overnight. Bake at 230 degrees in a closed pot.', 'Feed Gerald on Mondays.'),
  card('Steamed pudding', 2015, 'Dates, syrup and an old tea towel.', 'Tie the towel tightly. Steam for 90 minutes, and never look inside.', 'Serve with custard and a serious face.'),
  card('Salmon', 2021, 'One good fillet, lemon and dill.', 'Dry the skin well. Grill for 8 minutes, skin side down.', 'Tell the cat it is cabbage.'),
]
