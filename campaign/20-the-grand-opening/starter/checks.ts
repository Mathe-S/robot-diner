import { check } from '#diner/checks'

// Each check sends one guest to the square and looks at the result. The guests
// are 'Omar' (a regular), 'Rosa' (the owner), 'A man in a hat' (not the owner)
// and 'Grandma' (can't decide). Trouble can be 'cut-cook', 'cut-serve' or
// 'stove-out'. You can combine them.

check('the man in the hat pays for his noodles', { guest: 'A man in a hat' }, ({ work }) => {
  return work.includes('serve noodles for 10')
})

check('one plate in the dark', { guest: 'Omar', trouble: ['cut-serve'] }, ({ served }) => {
  return served.join() === 'curry'
})
