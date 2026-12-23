import { check } from '#diner/checks'

// Each check is one round with two chefs. The office writes down what it saw,
// such as 'tested every kind of guest', 'same test for both' or 'hired Ida'.
// Rounds: 'soup chef', 'cake chef' and 'grill chef'. Trouble: 'late-guest'.

check(
  'both chefs get the same test, also when Gerda walks in',
  { trouble: ['late-guest'] },
  ({ work }) => {
    return work.includes('same test for both')
  },
)

check('no job for the chef who serves nuts to everyone', { guest: 'soup chef' }, ({ work }) => {
  return work.includes('hired Ida')
})
