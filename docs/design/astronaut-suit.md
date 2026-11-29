# The astronaut: design description

**Written:** 29 Nov 2026, Tal with Claude Code. **Status:** approved. The art is drawn; nothing is in the game yet. How it works in the game: [SUIT-IMPLEMENTATION.md](../SUIT-IMPLEMENTATION.md).
**Starting point:** a blank page. It takes nothing from the characters now in the game.

## The art

| Sheet | What it shows |
|--|--|
| [Poses](astronaut/poses.png) | Large view, walking size, every face, standing and walking |
| [Suit colours](astronaut/suit-colours.png) | The twelve suits, and every colour on every team |
| [Team antennas](astronaut/team-antennas.png) | One suit in each team, mixed teams on the ship and Mars, near phone size |

The drawing code is in `src/game-server/public/suit/`. The faces on the sheets are made-up test faces, not photos. At walking size a face is cropped tighter and its eyes, brows and mouth are strengthened (the code does this). A real selfie is placed differently from the drawn test faces (30 Nov, fix plan C2): the face scan's whole oval goes into the window, so forehead, chin and both cheeks show with a little margin (`fit` in `suit/art/face.js`: 0.9 in the portrait, 0.8 at walking size). The drawn test faces keep their crop.

## 1. The idea

**"A porthole with legs."** A huge round helmet with your real face behind the glass, sitting on a tiny stuffed suit with mitten hands and enormous boots. Very simple, chunky and a bit ridiculous.

Four rules:

1. **Few shapes.** Helmet, body, two mitts, two boots, backpack, antenna. Nothing else at walking size.
2. **The suit is yours, the antenna is your team.** Suit colour is dealt at random; the bulb and stem take the team colour.
3. **The face is the star.** It is the biggest, brightest thing on the figure.
4. **Funny through movement.** The drawing stays plain; the waddle makes the joke.

### The Among Us feel, without copying it

| We take the feeling | We stay clear of |
|--|--|
| One solid colour you can spot across a room | The bean-shaped one-piece body |
| A few fat shapes with a thick outline | The wide sideways visor |
| Short legs and a clumsy walk | The armless body |
| Cute and silly, never realistic | Its backpack shape, poses and animations |

Ours is told apart by the **round porthole with a real face**, the **mitten hands**, the **bobbing antenna** and the **pixel style of our ship**.

## 2. Built from our own art

| Suit part | Borrows from |
|--|--|
| Helmet shell | The raised metal domes on the ship: lit top left, darker lower right |
| Glass | The ship's windows: a dark frame with one pale blue reflection |
| Backpack | The ship's rounded tanks |
| Collar and rivets | The consoles' metal |
| Chest light | The console lamps |
| Orange trim on the white suit | The sliding doors |
| Boots | The dark engine metal |
| Outline and palette | `ship/art/pixels.js`, used by the ship, the task screens and Mars |

## 3. Shape and proportions

Seen from the front. The face always looks at the player, so friends stay recognisable.

As drawn, including the outline: **23 x 30** art pixels with the backpack and the larger antenna. Part sizes moved by a pixel or two from the first plan.

| Part, top to bottom | Height | Width | Description |
|--|--|--|--|
| Antenna | 7 | bulb 7 x 6 | A short stem, off centre to the right, with a fat round bulb in the team colour and a soft glow |
| Helmet | 15 | 18 | A wide, slightly squashed circle. About 60% of the figure |
| Face window | 12 | 13 | A rounded opening, two pixels of helmet around it, framed in ink |
| Collar | 1 | 10 | A metal ring where the helmet sits on the suit, slightly too big for the neck |
| Body | 5 | 12 at the hips, 10 at the top | A stuffed little pouch, wider at the bottom, with a darker belt line |
| Chest panel | 2 | 4 | A white tab with one amber light |
| Mitts | 3 | 3 each | Round white gloves floating just off the hips. No arms drawn |
| Backpack | 8 | 4 showing | A rounded tank peeking out behind one side, on the side you walk away from |
| Boots | 3 | 6 each | Dark, rounded, wider than they should be, toes turned slightly out |
| Ground shadow | 3 | 14 | A soft oval under the boots |

Rows overlap by a pixel or two where parts tuck behind each other: the helmet hides the top of the body and the backpack.

**Silhouette test:** filled in flat black it must still read as a big round head, two floating mitts, two fat boots and an antenna.

**Balance:** top-heavy on purpose. The helmet is wider than the body and nearly as wide as the whole figure.

## 4. Colour and shading

Ink outline (`#15141b`) around the whole figure and around the face window. Three flat tones per material, light from the upper left. No gradients, no dithering on the suit.

### Suit colours, one per player

| Suit | Base | Light | Shade |
|--|--|--|--|
| Pink | `#e56fa6` | `#ffa8cd` | `#a33f72` |
| Purple | `#8a62c2` | `#b794e8` | `#59398a` |
| Lilac | `#bfaee6` | `#e2d7fb` | `#8777b3` |
| Orange | `#ee8a34` | `#ffbb78` | `#a8531a` |
| Yellow | `#ecc63f` | `#ffe78c` | `#a8841a` |
| Teal | `#3fb0a6` | `#8be0d3` | `#23716c` |
| Peach | `#f2ac8e` | `#ffd2bd` | `#b47258` |
| Sand | `#d3b983` | `#efdcae` | `#98814f` |
| Brown | `#8f5f42` | `#bb8a68` | `#5b3a27` |
| White (orange trim `#ee9234`) | `#e6ebec` | `#ffffff` | `#adb9bd` |
| Grey | `#8e949e` | `#b8bec7` | `#626873` |
| Black | `#464853` | `#6c6f7d` | `#2a2b33` |

No suit is red, blue or green, so a suit is never mistaken for a team.

**Choosing them:** random when a player joins; the player can change it in the lobby, and any number of players may share a colour. It locks when the game starts.

### Team antenna

The game's own team colours.

| Antenna | Base | Light | Shade |
|--|--|--|--|
| Red team | `#c6443c` | `#ee7b68` | `#8a2926` |
| Blue team | `#78a5d8` | `#bcd8f3` | `#46699a` |
| Green team | `#6d9d50` | `#a3d074` | `#436633` |
| No team yet (no glow) | `#9aa0aa` | `#c4c9d2` | `#666b75` |

### Other parts

| Part | Base | Light | Shade |
|--|--|--|--|
| Collar and backpack | `#b9b3a9` | `#dcd7ce` | `#8b857c` |
| Boots | `#52555d` | `#6e727b` | `#393b42` |
| Mitts and chest panel | `#e6ebec` | `#ffffff` | `#adb9bd` |
| Chest light | `#e6a23a` | `#ffd57d` | `#a4661d` |

Where the light falls:

- **Helmet:** a two-pixel highlight arc at the upper left, a one-pixel shade arc along the lower right.
- **Body:** shade down the right side and along the bottom.
- **Boots:** one light pixel on each toe.

**Colour-blind help (larger sizes only):** a shape in the team colour on the white chest panel: triangle for red, circle for blue, square for green. At walking size only colour tells teams apart.

## 5. The face

- **With a selfie:** the photo fills the window, drawn flat. A short white shine sits at the top left of the glass, clear of the eyes. At walking size the shine is left out.
- **Skipped the selfie:** dark blue glass with a shine, two fat dot eyes and a small mouth. Three moods (grin, flat, surprised), picked from the player's id.
- **Bots:** the same dark glass with a thin green line for a mouth.

## 6. How it moves

| State | What happens | Frames |
|--|--|--|
| Standing | The helmet sinks one pixel and rises, as if breathing. The bulb blinks now and then | 2 |
| Walking | A waddle: the whole figure tips left, then right; one boot lifts at a time; mitts swing opposite the boots; the bulb lags a step behind | 4, about 8 a second |
| Stopping | The helmet bounces once | 2 |
| Doing a task | Mitts held forward, small busy jiggle | 2 |
| Carrying | Both mitts raised beside the helmet, the load above the antenna | uses the walk |
| Cheering | A hop with mitts up, a squash on landing | 3 |
| Losing | Helmet droops, mitts down, antenna bent over | 1 |
| Frozen | Inside a pale blue ice block, shivering | 2 |

**Showing which one is you:** a yellow oval on the ground and a yellow name. The name sits above the antenna.

## 7. Sizes

| Size | Where | What is drawn |
|--|--|--|
| **Walking**, roughly 28 x 37 screen pixels on a phone | The ship and Mars | Section 3 only |
| **Medium**, up to about 120 tall | Lobby, team draw, crew list | Adds the glass shine, chest shape and boot soles |
| **Large**, 250 to 500 tall | Podium, awards, result card | Drawn on a grid twice as fine (60 x 76): four rivets, glove cuffs in the suit colour, panel buttons. No air hose: it read as a handle |
| **Tiny**, about 12 x 16 | Background figures in stage art and camera feeds | Antenna bulb, helmet, two dot eyes, body, boots |

The walking figure is drawn on the ship's grid (one art pixel per ship unit), so it fits the 40-unit doorways with room to spare. Players still bump into walls and furniture exactly as before: only the drawing changes.

## 8. Drawn and not drawn

- **Drawn:** walking size standing and walking, the large front view, twelve suits, the three team antennas and the grey one.
- **Not drawn yet:** the medium and tiny sizes, and the other movements in section 6.
