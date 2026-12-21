# Tactical simulator: how each strategy turns into movement

The simulator composes a clip from two libraries. A strategy is a pair: an **attack pattern** (what we do with the ball)
and a **defence pattern** (what we do without it), plus a few numbers (tempo, line height, width).
"With ball" plays our attack pattern against the opponent's defence pattern and always ends in a goal.
"Without ball" plays the opponent's attack pattern against our defence pattern; the ending comes from our defence pattern.

## Attack patterns (with ball)
| id | movement | who decides (stats) |
|----|----------|---------------------|
| build | keeper to centre-back, carry, through the midfield, to the best matchup, shot | passing and vision pick the link players, best matchup gets the ball |
| counter | long quick ball to the fastest runner, second runner overlaps, cross-field pass, shot | speed picks the runner, shooting picks the finisher |
| wings | ball to the winger with the best dribble matchup, overlap run, cross, header or volley | dribble vs his marker, strength for the header |
| direct | long ball to the strongest striker, hold-up, lay-off to the arriving runner, shot | strength for the target, shooting for the finisher |
| tri | triangles in midfield, rotating, then a through pass | hub is the best passer or vision player |
| long | pass around, drag defenders away, power shot from the edge | shooting stat |
| iso | clear out the side, 1 vs 1, feint, cut inside, shot | best dribbler |
| pressWin | we win the ball high with a tackle, quick pass, shot | speed and defence of the presser |
| overload | crowd one side with 3 players, then one long diagonal to the free far winger | vision for the switch |
| wall | one-two passes, each one-two moves us up the pitch, shot | passing |
| through | circulate, through ball between the centre-backs to a diagonal run, 1 vs keeper | vision for the passer, speed for the runner |
| stepup | centre-back carries out of defence as an extra man, overlaps, shot | defence and passing of the centre-back |
| decoy | striker runs wide and drags the marker, winger cuts into the hole, shot | speed and vision |

## Defence patterns (without ball) and how the clip ends
| id | shape and movement | ending |
|----|--------------------|--------|
| press | line high, two pressers close the carrier and cut the lane | tackle, ball won |
| counterpress | three players swarm the carrier at once | tackle, ball won |
| block | two compact banks deep, only one jockeys | the shot is blocked, or a weak shooter blazes it wide |
| zone | banks shift with the ball, nearest man steps out | tackle in the pocket |
| funnel | inside shoulder blocks the middle, carrier is pushed to the touchline | hard-angle shot goes wide, or the cross is cleared |
| trap | midfield closes a triangle around the ball in the middle third | tackle, ball won |
| mark | each defender follows his man at a distance set by the gap | pass intercepted |
| offside | whole line steps up together | through ball, line wins it back |
| physical | nearest defender challenges body to body | shoulder challenge wins it |
| libero | one sweeper sits behind the line | through ball cleared by the sweeper |
| trigger | waits in a mid block until a back pass or heavy touch, then presses | tackle after the trigger |

## Marking rules (both modes)
Attackers are ranked by threat (shooting, dribble, speed, passing). Each one in turn takes the defender who suits him best
(defence, speed against a fast attacker, strength against a strong one), not simply the one in the same position.
The distance is set by the gap: a faster attacker gets a cushion, a better dribbler gets a cover player behind the marker,
a weak technician is pressed tight, otherwise normal tight marking. With unequal teams the extra attacker is free,
and the caption says so.

## Strategies
Existing 22 map to pairs of the libraries; the 8 new ones are: funnel to the touchline, midfield trap, overload and switch,
wall pass and burst, through ball, trigger press, stepping-up centre-back, decoy runs.
The recommendation per team is the highest score of (team strength in the strategy's weighted attributes minus team average)
plus half of the edge over the opponent, with a short reason naming the two attributes where the team leads.
