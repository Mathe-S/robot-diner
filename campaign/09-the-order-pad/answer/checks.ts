import { check } from '#diner/checks'

// The tables here are 'Mumblers', 'Vague table' and 'Hungry table'.

// work lists what the robots did, such as 'print 3 curry', 'ask' or 'mona'.
check('the correction counts', { guest: 'Mumblers' }, ({ work }) => work.includes('print 3 curry'))

check('the robot asks how many', { guest: 'Vague table' }, ({ work }) => work.includes('ask'))
