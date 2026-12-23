import { check } from '#diner/checks'

// Each check cooks one order in the test kitchen and looks at the result.
// Trouble can be 'note' or 'cut-chef'.

check('the chef sees the dish first', ({ work }) => work.includes('chef: yes'))

check('the guest gets what the chef approved', { trouble: ['note'] }, ({ happy }) => happy)
