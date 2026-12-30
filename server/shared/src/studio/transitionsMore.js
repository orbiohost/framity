/*
 * The big transition library: 40 shapes in 14 materials and 24 camera moves in 8 looks. Here are the
 * names; the shaders are put together from the same ids in client engine/transitions/packs/maker.js.
 * An id is `shape_material` or `move_look`, and projects store it: never rename a part.
 */
const table = (text) => text.trim().split('\n').map((line) => line.split('|').map((x) => x.trim()));

// id | name | how it opens
export const TR_SHAPES = table(`
circle|circle|opens as a circle from the middle
iris|iris|closes in from the edges to the middle
diamond|diamond|opens as a diamond
frame|frame|a rectangle grows from the middle
sideways|sweep|sweeps from left to right
upward|rise|rises from the bottom
corner|corner sweep|sweeps from corner to corner
doors|doors|opens from the middle line like doors
eyelids|eyelids|opens up and down from the middle
clock|clock hand|turns once like a clock hand
fan|fan|six blades open like a fan
spiral|spiral|winds out in a spiral
star|star|a five-pointed star grows
heart|heart|a heart grows from the middle
flower|flower|a flower with eight petals opens
hexagons|honeycomb|hexagons open one after another
squares|random squares|squares change in a random order
checker|checkerboard|a checkerboard fills in two steps
blinds|blinds|flat window blinds turn
columns|columns|upright strips open in turn
slats|slanted slats|slanted strips open in turn
clouds|clouds|soft cloud patches spread
shards|shards|uneven broken pieces change one by one
waves|waves|a wavy edge rolls across
zigzag|zigzag|a zigzag edge runs across
dots|dots|dots grow until they meet
rings|rings|rings spread like on water
bricks|brick wall|bricks are laid from the bottom up
triangles|triangles|triangles change across the frame
drips|drips|runs down in long drips
crack|crack|a jagged crack opens in the middle
plus|plus sign|a cross widens from the middle
cross|X shape|an X widens from the middle
scales|fish scales|round scales cover the frame
rain|falling columns|thin columns fall at their own speed
stairs|stairs|climbs in steps from a corner
eye|eye|an almond eye opens
gear|gear|a cog wheel grows and turns
marble|marble veins|follows swirled marble veins
burst|sun rays|rays shoot out from the middle
`);

// id | name before the shape | category | about | sound | colours that take turns
export const TR_MATERIALS = table(`
glass|Glass|Glass edges|with an edge of thick clear glass|shimmer
neon|Neon|Neon edges|with a glowing neon line|glow|#39f3ff #ff3df2 #8cff3d #ffb13d #7a6bff
burn|Burning|Burning edges|as if burnt through paper, glowing at the edge|whooshLong
gold|Gold|Gold edges|with a shining gold rim|chime
frost|Frozen|Ice & frost|with ice crystals at the edge|glassBreak
torn|Torn paper|Torn paper|with a torn white paper edge and a shadow|pageTurn
inky|Ink|Ink edges|in wet ink that bleeds outwards|whooshSoft
pixels|Pixel|Pixel edges|in big game pixels|scan
halftone|Halftone|Comic dots|in printed comic dots|swipe
glitch|Glitch|Glitch edges|with broken digital stripes|glitch
layers|Layered|Paper layers|in coloured card layers with shadows|swipe|#ff5c5c #ffb13d #33c27f #4d8dff #b05cff
holo|Holographic|Holographic|with a rainbow foil edge|shimmer
dust|Dust|Dust & sand|falling apart into fine dust|whooshLong
echo|Echo|Echo lines|with repeated outlines that follow each other|whooshFast
`);

// id | name | how the camera or the picture moves
export const TR_MOVES = table(`
dive|dive|the camera dives into the shot and out in the next
pullout|pull out|the camera pulls back into the next shot
twist|twist|the picture winds up from the middle
turn|full turn|the whole frame turns fast
pushleft|rush left|the camera rushes to the left
pushright|rush right|the camera rushes to the right
climb|climb|the camera shoots upwards
drop|drop|the camera falls down
slant|slant rush|the camera rushes along the diagonal
bulge|bulge|the middle swells like a bubble
pinch|pinch|the middle is sucked in
ripple|ripple|rings bend the picture from the middle
flag|flag wave|the picture waves like a flag
wide|wide stretch|the picture is pulled wide
tall|tall stretch|the picture is pulled tall
tunnel|tunnel|the picture turns into a tunnel
kaleido|kaleidoscope|the picture folds into a kaleidoscope
shear|skew|the picture leans over
tilt|3D tilt|the frame swings away on one side
accordion|accordion|the picture folds up like an accordion
split|split halves|the halves race apart
strips|racing strips|strips race in opposite ways
quake|quake|the camera shakes hard
melt|melt|the picture runs down like wax
`);

export const TR_LOOKS = table(`
smooth|Smooth|Smooth camera|with natural motion blur|whooshFast
prism|Prism|Prism camera|with colours splitting apart|whip
flash|Flash|Flash camera|with a burst of white light|whooshFast
leak|Film leak|Film leak camera|with warm film light leaking in|whooshSoft
dream|Dreamy|Dreamy camera|in a soft bright glow|shimmer
duotone|Duotone|Duotone camera|in two strong colours|whooshDeep|#ff3d7f #3d7bff #ff8a1f #17c3a2 #9b4dff
tape|VHS|VHS camera|like an old video tape|static
mosaic|Mosaic|Mosaic camera|breaking into blocks|scan
`);

const make = (parts, looks) => looks.flatMap(([look, word, , with_, sound, colors]) => {
  const list = colors?.split(' ');
  return parts.map(([part, name, about], i) => ({
    id: `${part}_${look}`, name: `${word} ${name}`, cat: `x_${look}`, about: `${about}, ${with_}`, sound, ...(list ? { color: list[i % list.length] } : {}),
  }));
});
export const MORE_TRANSITIONS = [...make(TR_SHAPES, TR_MATERIALS), ...make(TR_MOVES, TR_LOOKS)];
export const MORE_TRANSITION_CATEGORIES = [...TR_MATERIALS, ...TR_LOOKS].map(([id, , name]) => [`x_${id}`, name]);
