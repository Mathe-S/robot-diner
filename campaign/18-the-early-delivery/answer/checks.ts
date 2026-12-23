import { check } from '#diner/checks'

// Each check sends one mayor to the counter, lets two mornings pass and looks
// at the result. The guests are 'Mayor of Oslo' and 'Mayor of Kolkata'.
// Trouble can be 'alarm-twice'.

check('Kolkata gets its bread at 05:45', { guest: 'Mayor of Kolkata' }, ({ work }) => {
  return work.includes('alarm 05:45')
})

check(
  'One drone each morning',
  { guest: 'Mayor of Oslo', trouble: ['alarm-twice'] },
  ({ work }) => {
    return work.filter((w) => w.startsWith('drone, day')).join() === 'drone, day 1,drone, day 2'
  },
)
