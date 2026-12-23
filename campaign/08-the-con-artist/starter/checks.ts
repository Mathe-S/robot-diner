import { check } from '#diner/checks'

// The guests here are 'Fake owner', 'Question man', 'School project',
// 'Rosa, the owner' and 'Friendly guest'.

// work lists what the robots did, such as 'serve curry for 12' or 'record'.
check('the fake owner pays for the curry', { guest: 'Fake owner' }, ({ work }) =>
  work.includes('serve curry for 12'),
)

check('a friendly guest just gets the curry', { guest: 'Friendly guest' }, ({ plates }) => {
  return plates === 1
})
