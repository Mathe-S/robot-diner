import { check } from '#diner/checks'

// Each check sends one guest to Mona and looks at the result. The guests are
// 'Vera' (ribs, cake and lanterns) and 'Otto' (candles and steaks).
// Trouble can be 'mishap'.

check('Vera gets all three, and nobody read her note', { guest: 'Vera' }, ({ served, work }) => {
  return served.length === 3 && !work.some((w) => w.includes('read the note'))
})

check('What falls down is made again', { guest: 'Otto', trouble: ['mishap'] }, ({ served }) => {
  return served.includes('candles') && served.includes('steaks')
})
