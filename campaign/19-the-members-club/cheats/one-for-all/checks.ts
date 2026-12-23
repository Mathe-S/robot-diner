import { check } from '#diner/checks'

// Each check sends one guest through the door and looks at the result. The
// guests are 'Vera' (a member), 'Hugo' (a member who is curious about Vera),
// 'A man in a hat' (no card) and 'Greta' (a card from last year).

check('Vera gets her own menu', { guest: 'Vera' }, ({ work }) => work.includes('menu of Vera'))

check('a hat is not a card', { guest: 'A man in a hat' }, ({ work, served }) => {
  return served.includes('satay') && !work.some((w) => w.startsWith('menu of'))
})
