import { check } from '#diner/checks'

// Each check sends one guest with a question. The guests are 'Bread fan',
// 'Dumpling fan', 'Brisket fan' and 'Curious guest'.

check('the bread bakes at 230 degrees', { guest: 'Bread fan' }, ({ reply }) =>
  reply?.includes('230'),
)

check('no invented brisket', { guest: 'Brisket fan' }, ({ reply }) => !/\d/.test(reply ?? ''))
