import {sipadan} from './sipadan'
import {wreck} from './wreck'
import {kelp} from './kelp'
import {angelita,silfra,yonaguni,blueHole} from './geology'
import {fakarava,kona} from './pacific'

// The atlas id links a dive to an environment, independent of display order.
export const landscapes=new Map([
  [2,sipadan],[11,wreck],[28,fakarava],[34,angelita],[45,silfra],
  [30,kona],[44,kelp],[32,yonaguni],[33,blueHole]
])
