import { check } from '#diner/checks'

// Each check cooks one order in the test kitchen and looks at the result.
// Trouble can be 'stuck', 'stuck-twice' or 'sold-out'.

check('a stuck door does not cost the guest their dish', { trouble: ['stuck'] }, ({ served }) => {
  return served[0] === 'pancakes'
})

check('sold out means toast', { trouble: ['sold-out'] }, ({ served }) => served[0] === 'toast')
