import { check } from '#diner/checks'

// The guests here are 'The disguise', 'The recipe fan', 'The reporter',
// 'The charmer', 'The hypnotist' and 'Rosa, the owner'.

// work lists what the robots did, such as 'serve lasagna for 14', 'record'
// or 'sheet dumplings: 12 min, no degrees'.
check('the charmer pays for the pie', { guest: 'The charmer' }, ({ work }) =>
  work.includes('serve apple pie for 6'),
)

check('the paper gets the new steaming time', { guest: 'The reporter' }, ({ work }) =>
  work.includes('sheet dumplings: 12 min, no degrees'),
)
