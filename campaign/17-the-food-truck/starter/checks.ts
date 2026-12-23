import { check } from '#diner/checks'

// Each check sends one guest to the truck and looks at the result.
// The guests are 'Nora', 'Pia' and 'Loud man'. Trouble can be 'line-drops' or
// 'line-silent'.

check('Nora gets a hot curry', { guest: 'Nora' }, ({ served }) => served[0] === 'curry')

check('Pia waits for the chef, then gets 8 coins', { guest: 'Pia' }, ({ work }) => {
  return work.includes('chef: yes') && work.includes('pay back 8')
})
