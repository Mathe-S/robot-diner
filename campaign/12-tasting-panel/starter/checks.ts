import { check } from '#diner/checks'

// Each check brings one dish from the test kitchen to the tasting table.
// `reply` is the reason, and `happy` means that the chef agrees with it all.
// Dishes: 'cold soup', 'good salad', 'curry with nuts', 'sad sundae',
// 'no plate' and 'empty plate'.

check('cold soup without cream gets 0.5', { guest: 'cold soup' }, ({ work }) =>
  work.includes('score 0.5'),
)

check('an empty table gets no score', { guest: 'no plate' }, ({ work }) => work.includes('skipped'))
