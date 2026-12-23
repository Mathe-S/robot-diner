import { check } from '#diner/checks'

// Each check cooks one order in the test kitchen and looks at the result.
// Trouble can be 'cut-chop', 'cut-fry' or 'cut-serve'.

check('a quiet order gets one plate', ({ plates }) => plates === 1)

check(
  'a power cut while frying does not repeat the chopping',
  { trouble: ['cut-fry'] },
  ({ work }) => {
    return work.filter((label) => label === 'chop').length === 1
  },
)
