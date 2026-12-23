import { check } from '#diner/checks'

// Each check sends one guest to the robot and looks at the result.
// The guests are 'Ana', 'Nut allergy', 'Table 4' and 'Tired guest'.

check('Ana hears about her dumplings', { guest: 'Ana' }, ({ reply }) =>
  reply?.includes('dumplings'),
)

check('the bill needs a table number', { guest: 'Table 4' }, ({ work }) => work.includes('bill(4)'))
