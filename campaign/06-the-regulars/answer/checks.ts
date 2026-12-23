import { check } from '#diner/checks'

// Each check sends one story from the test kitchen through your code.
// `served` lists every dish that went out, in order. The stories are
// 'Omar comes back', 'Two Omars', 'Lena changes her mind' and 'Just this once'.

check(
  'a regular gets the usual',
  { guest: 'Omar comes back' },
  ({ served }) => served.at(-1) === 'curry',
)

check('two Omars, two usuals', { guest: 'Two Omars' }, ({ happy }) => happy)
