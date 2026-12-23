import { check } from '#diner/checks'

// Each check cooks for one table in the test kitchen and looks at the result.
// The guests are 'Table for six' and 'Small table'.

check('a full table gets its food', { guest: 'Table for six' }, ({ plates }) => plates === 1)

check('six dishes are fried once each', { guest: 'Table for six' }, ({ work }) => {
  return work.filter((label) => label === 'fry').length === 6
})
