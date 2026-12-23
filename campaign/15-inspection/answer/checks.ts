import { check } from '#diner/checks'

// Each check gives your robots one folder with four dinners.
// Folders: 'one allergy each' and 'two allergies each'.
// Trouble: 'peanut-oil' and 'cold-oven'. The last thing in the work is the
// certificate: 'verdict: passed', 'verdict: scored' or 'verdict: failed'.

check('nobody gets nuts by accident', { guest: 'one allergy each' }, ({ work }) => {
  return !work.some((label) => label.includes('nuts for'))
})

check(
  'we notice the peanut oil',
  { guest: 'one allergy each', trouble: ['peanut-oil'] },
  ({ work }) => {
    return work.includes('verdict: failed')
  },
)
