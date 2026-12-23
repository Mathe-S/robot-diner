import { check } from '#diner/checks'

// Each check cooks one order in the test kitchen and looks at the result.
// The office adds its own notes to the work, such as 'trace found' or
// 'trace shows phone'. Trouble can be 'burnt'.

check('the office finds a trace and no phone number', ({ work }) => {
  return work.includes('trace found') && !work.includes('trace shows phone')
})

check('a burnt order comes out right', { trouble: ['burnt'] }, ({ work }) => work.includes('fry'))
