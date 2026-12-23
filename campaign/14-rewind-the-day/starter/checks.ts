import { check } from '#diner/checks'

// Each check puts one of yesterday's orders on the desk.
// Orders: 'sweet lasagna' and 'good quiche'. The work shows what was done
// today, such as 'charge the guest', 'chop', 'season from sack 8' or
// 'bake, with a candle'.

check(
  'nobody pays twice',
  { guest: 'sweet lasagna' },
  ({ work }) => !work.includes('charge the guest'),
)

check('the lasagna still has its candle', { guest: 'sweet lasagna' }, ({ work }) => {
  return work.includes('bake, with a candle')
})
