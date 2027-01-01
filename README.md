# Audience Layout Designer

A responsive audience seating planner for an orchestra-level auditorium. Configure rows and columns independently for nine sections: front, middle, and rear, each divided into left, center, and right.

## Development

- `npm run dev` starts the development server.
- `npm run build` creates a production build.
- `npm run lint` runs Oxlint.
- `npm run test:venues` checks venue lineups, URL selection, room transforms, panorama landmark registration and the projected-room UV inverse.
- `npm run test:click-track` checks Crossroads click-track capacity and run estimates.

Built with React, TypeScript, and Vite.

## Venues

The **Venue** selector switches between **Meydenbauer** (the original venue),
**Crossroads Community Center**, the **Rehearsal Room** and **Redmond High School**. Venue selection is included in the URL;
for example, `?venue=crossroads#/stage` and `?venue=crossroads#/3d` link directly
to Crossroads. Existing Meydenbauer hash links remain valid. Switching venues
does not discard Meydenbauer's audience settings or selected piece scene.

The **Rehearsal Room** has a flat schematic layout in
`?venue=rehearsal#/stage` and `?venue=rehearsal#/3d`. The string arcs open
toward the front edge of the floor, just in front of the conductor's podium.
The outermost desks sit flush with the front edge and face straight across the
stage. The remaining desks spread along each arc toward the center line.
The center seam uses a regular desk gap rather than a fixed aisle. Gaps are
capped at 3 ft, or 2 ft on row 4 to keep its desks nearer the ends.
Each arc runs straight back from its flush desks, then turns as a true half
circle around the conductor. Rows step out 4 ft across the stage, starting
5.5 ft to either side of the conductor. They use the same depths as Redmond
High School: row 1 is 1.25 ft shallower than the original layout, and rows 2
through 4 are 1 ft shallower. From the conductor's left: the first arc seats 2 first
violins, 2 cellos, 2 violas, and 2 second violins; the second seats 2 first
violins, 4 cellos, 4 violas, and 2 second violins; the third seats 4 first
violins, 4 cellos closer to the center line, 2 violas, and 6 second violins.
The third-row violas are a hoped-for desk, not yet in the headcount: the Stage
view draws them dashed, the 3D view semi-transparent, and the lineup lists them
as "+2 hoped". The fourth
seats 6 first violins and 3 second violins (a pair at the outside, then a
single). The fifth row seats 2 first violins at the stage-right end, then the
four basses curving on just outside the same arc for instrument room, 3.5 ft
apart so they reach no deeper than the third-row cellos, and 2 second violins
on stage left.
The principal flute and oboe flank the
conductor's center line, with the principal clarinet and bassoon directly
behind them. Winds and brass share 3 ft spacing across each row, with the
brass shifted 1.5 ft stage right so their bells point between the wind players.
The front
brass row seats 4 horns, 5 trumpets, 4 trombones and tuba, from stage right to
stage left; the other 3 horns sit in the gaps behind. The harp is on stage left,
beside the third-row second violins. While the Pathétique concert is in
rehearsal, the percussion matches Redmond High School's setup, shifted with
the brass: the touching-rim timpani arc, the snare and one swap station stage right and
everything else stage left, with the same **Scene** selector. The room's
program and percussion will change with each concert over the season. The Stage
view shows 87 seats plus harp, timpani and percussion; its lineup lists 91 players, adding 1 timpanist and 3 percussionists. The floor outline is a drawing guide,
not a measured room boundary; confirm the room and clearances before setup.

**Redmond High School** (`?venue=redmond#/stage` and `?venue=redmond#/3d`)
seats the same orchestra and arc pattern on the Performing Arts Center stage.
The stage was fitted from the 360° photo on the venue's Facilitron listing,
scaled by a 7 ft door and the lectern to a lens height of about 4.05 ft, so
dimensions are roughly ±5%. The plan shows the 44 ft proscenium opening, its
side walls, the wings behind them, the cyclorama and the raised pit lift. The
header height, wing extents and house are estimates. It uses the Rehearsal
Room's arc depths and desk spacing rules, with narrower arcs to fit the stage.
The strings' front line is 1 ft
upstage of the pit-lift seam, with the conductor 2 ft behind it, and the flush
outside violin desks stand in one line across the stage. The rows step out
slightly less than 4 ft, leaving 6 in between the fifth-row violins' chair
backs and the proscenium walls. The winds, brass and harp sit 1.75 ft
closer to the strings than in the Rehearsal Room, keeping the harp 1.5 ft from
the second violins. The four timpani form a centered, touching-rim arc
that opens upstage, matching the deeper 45-degree Meydenbauer setup.

The **Scene** selector in the stage plan and 3D view follows the
[Pathétique concert plan](https://github.com/Redmond-Tech-Orchestra/planning/blob/main/concerts/2027-04-pathetique.md).
The orchestra seating and all percussion marks stay fixed; changeovers only swap
gear in place. Stage right, the snare and a swap station (mark tree, then the
Masquerade table) split the space between the rear horns and timpani into three
equal gaps. Stage left, bass drum, crash cymbals and tam-tam sit close to the
timpani, with a swap station outside the tam-tam (xylophone, then the Masquerade
cymbals). The auxiliary percussion's downstage edges line up with the
farther-downstage rim of the two middle timpani (the 29-inch drum). Dashed
percussion on the plan (gray in 3D) is set but not played in the selected piece.

| Scene | Percussion setup |
|---|---|
| Night on Bald Mountain | Set the mark tree (wind chimes substitute) beside the snare and the xylophone outside the tam-tam. Bass drum, snare, crash cymbals and tam-tam are also active. Keep the Masquerade gear offstage. |
| Morning Mood | Timpani only; no gear moves. |
| Masquerade | After Morning Mood, swap the mark tree for the auxiliary table beside the snare, and the xylophone for the suspended cymbal and chain on ride cymbal (sizzle substitute) outside the tam-tam. Nothing else moves. The table holds triangle, tambourine (timpanist doubles), castanets, low and high cowbells, slapstick (whip substitute), ratchet, vibraslap, motor horn and three kazoos. |
| Tchaikovsky Symphony No. 6 | At intermission, clear the snare, table and cymbal stands. Nothing else moves. |

The 3D view opens on the **photo-projected hall**, like the Crossroads room.
The 360° photo is projected from its fitted tripod onto low-poly proxy
geometry for the stage, proscenium, stage house and house, and the schematic
deck and walls are hidden. **Hall view** in View controls switches back to the
schematic stage. The Camera menu adds **360 photo tripod**, which looks upstage
from the lens, **Audience photo camera**, which reproduces the listing's
photo of the house from the stage, and **Center house photo camera**, which
reproduces its centered photo of the stage from the house. Drag to look around and WASD to fly as
usual; the photos only line up from near their cameras, and surfaces smear
when seen at a grazing angle from elsewhere.

The house is dim and low in resolution in the 360, so the listing's audience
photo (`public/redmond/redmond-pac-house.jpg`) is projected as a second,
perspective source. Its camera was fitted to seven points where the 360's floor
tape crosses the pit seam (about 2 px RMS) plus feature matches on the seating
and booth: an ultra-wide phone lens (about 105° horizontal) 5.55 ft above the
deck, 3.25 ft upstage of the tripod, level within 0.4° and pitched 4.4° down.
House surfaces the photo sees, and that face its camera, take its colors,
feathered into the 360 at its frame edges; everything else keeps the 360.
The house geometry is estimated from the photos' rays and seat sizes, so
expect about 10% error: the house floor is 3 ft below the deck, the front
seating block rakes up to a cross aisle about 2.5 ft above the deck, the rear
block steps up from a 5 ft wall to 11 ft at the back wall, 26 ft past the pit
seam, and the side walls splay out about 18° toward the back. Side galleries
5 ft deep run along both walls about 16.5 to 20 ft above the deck, and the
house ceiling is a flat 28 ft.

The stage keeps the 360. The listing's centered house photo
(`public/redmond/redmond-pac-center.jpg`) fills house faces that face the back
of the hall, which neither the 360 nor the audience photo can see: the
proscenium's and header's house faces and the lift front. The audience photo
still takes priority wherever it sees a face. The center photo's camera was
fitted to the opening's base corners, the cyclorama's floor corners and the
lift front (about 3 px RMS), with a lens of about 68? horizontal; the 24 ft
header then lands on the photo's header edge. The fit puts this camera about
72 ft from the proscenium, behind the house model's back wall, although the
photo was taken a few rows behind the cross aisle, so the house is likely
deeper than modeled.

All three photos (`public/redmond/redmond-pac-360.jpg`,
`public/redmond/redmond-pac-house.jpg` and
`public/redmond/redmond-pac-center.jpg`) are from the Facilitron listing;
confirm redistribution rights before publishing them.

Crossroads also has a **Click Wiring** tab at `?venue=crossroads#/wiring`.
It is a subway-style connection schematic, not a stage-position drawing:
laptop and interface feed the three amps directly, then labeled amp
channels, passive splitter hubs and small listener dots. The wireless
transmitter is fed from a spare winds-amp output; receivers are shown
separately, including assigned and unassigned receivers. Amp routes use purple,
green and gold to match the stage chair groups; wireless links are dashed blue.
The map reuses the selected layout's click-track plan. Extension lengths appear
as colored cable badges directly on the shared feeds and musician branches:
blue for 10 ft, purple for 2 m and teal for 6 ft. Dashed amber `NO EXT`
branches identify players relying on their headphone cord alone; each stop
shows the headphone-cord length still needed for the planned floor route.
`OWN` marks the conductor's confirmed long cord. A compact key beneath the
wireless receivers shows stock usage and the headphone-only player count,
instead of an allocation table above the map. An interactive **Equipment
checklist** includes camera and recording equipment, patch cables, extension
stock, listening sets, power gear, wireless receivers and optional spares.
Individual cord-reach estimates remain on the
map for venue day. Check off complete
quantities while inventorying, then use **Clear all** to reset it for day-of
packing. Checkmarks are saved per venue in browser
`sessionStorage`, surviving reloads and view changes in that tab, but not
permanently after the tab is closed. Storage failures are shown inline.
Checking an item does not edit the inventory or cable allocation.
The three 1/4-inch patch-cable checklist entries are listed by estimated length;
refer to the connection notes for plug compatibility before use.
Power extensions are grouped by length, including the optional camera cord.
The front audio cart is provided by the venue and the electric violin player
brings their own amp, so neither is on the packing list. The power plan still
reserves an outlet for the player's amp.
On smaller screens, scroll the diagram horizontally to keep labels readable.
Switching to Meydenbauer from this tab returns to Stage because no Meydenbauer
click-track plan is defined.

Crossroads defaults to **Rear wall**. The **Facing** dropdown in the top navigation
also offers **Park windows** in Stage, 3D and Click Wiring. Both use the long direction
of the room and keep the orchestra's internal spacing, microphones and click wiring
together. The choice is saved in browser `localStorage` with the room comparison.
The Stage view keeps the orchestra upright
and moves the labeled room walls, exit study bands, power and camera markers
around it. The Click Wiring power plan and checklist use the selected room placement;
the internal cable assignments are unchanged.

The 3D tab opens in the **walkable photo-projected room**, looking from the side
the orchestra faces at 15 ft high. The field of view automatically frames the whole
orchestra, including on narrow screens. The **Room view** and **Camera**
menus sit in the top navigation bar beside the venue picker. Choosing **Free view**
after a camera, or pressing Home, restores the default view. The same menu offers:

- **Main cam (rear wall)** / **Rear camera (by glass)**: the main tripod stands
  behind the conductor on the center line, 2 ft inside the rear wall in the default
  layout or 1.5 ft inside the windows when facing the park. The lens is 7.5 ft above
  the floor (the Meydenbauer 3 ft platform plus 4.5 ft tripod). Its focal length is
  fitted so the orchestra fills a 16:9 frame; the default layout needs about 20 mm
  full-frame equivalent. Check actual framing and tripod clearance on site.
- **Stage DJI**: the 120 degree DJI and conductor-facing phone pole between the conductor
  and the center winds. On the flat Crossroads floor the DJI tilts 20 degrees down to
  take in the seated winds. It rotates with the orchestra and retains the same angle.
- **Rear phone (glass)** / **Rear-wall table phone**: a landscape phone on its
  main (1x) camera, modeled as about 26 mm full-frame equivalent, angled from behind
  the orchestra toward the conductor. The 4 ft high phone sits on a 3 by 2 ft table
  near the windows by default or near the rear wall when facing the park.
  The glass-side table is shifted away from the estimated window-exit fin while
  retaining a similar angle. Check its clearance and the sightline on site.
- **Brass cam (tripod)** / **Kitchen sill phone (brass)**: a landscape
  phone on its main camera (about 26 mm equivalent), panned to center the brass,
  their stands and trumpet riser. When facing the park it uses a small clamp on
  the kitchen sill. The default layout needs a separate tripod, proposed about
  4.5 ft inside the opposite wall at a 3.9 ft lens height. This position is outside
  the modeled exit bands, but the exits and divider are approximate; confirm safe
  access, support and sightlines on site. Phone lenses vary, and seated players are
  not modeled, so the framings are approximate.

All four show a 16:9 frame overlay; dragging or moving leaves the camera view. The movable 3D room remains available from
**Room view**, and Home restores its default orbit. The fixed 360 and original
schematic modes, the orientation presets panel, the tripod and overhead shortcuts,
and the approximate-area tint have been removed, as has the on-screen **Fit study**
list (`placementWarnings` in `src/CrossroadsRoom.ts` still computes it for the tests). The actual orchestra models and
relative player spacing are reused without scaling. Other venues are unaffected.

The default lengthwise placement puts the windows behind the orchestra. The
park-facing option rotates the layout 180 degrees about the room center and
keeps the trumpet riser clear of the modeled rear-exit fin. In the default
layout a trombone stand reaches the approximate side-exit study band,
and the piano is close to the serving-counter side. A photo-estimated window-end
fin projects about 5.5 ft into the room; the crash cymbals sit near
it in the model. The crash cymbals and bass drum also reach the extended window-exit
study band. The fin and doorway positions are uncertain by several feet, so they
may overlap the layout. The default layout is kept set back until the wall and
door approach can be measured.
Check exit access, counter clearance, camera sightlines and all other clearances
on site before using either option. These are geometric comparisons, not
verified access or acoustic designs.
It keeps the lineup unchanged: the tuba joins the horn line
directly behind bassoon 2, the horns move one chair toward the center line, the
trombones and trumpets slide one chair along their 15 degree line (trombone 1 takes
the old tuba seat). Percussion moves back in line with the horn and brass row on
stage right, and the piano takes its old place beside the outer winds, with the open lid toward
stage right. When flute 4 was added to the outer end of the flute row, the piano moved 1 ft
upstage to keep about 1 ft of clearance; moving it outward would overflow the short wall.
Both turn so the percussionist and pianist face the conductor; the harp
is unchanged. The modeled bounding width is about 32.8 ft instead of 39.2 ft, leaving
roughly 1.6 ft per side of the nominal 36 ft wall, and the depth is about 34.4 ft
because percussion now sets the back line in the clear exit-side corner. The piano sits
roughly on the axis of the wind pair's stage-right capsule, facing it with the closed spine.
Brass bell axes still pass beside the wind
pair, but the nearest trombone's axis now misses it by about 6 ft instead of 9 ft.
This shared arrangement survives refreshes and view changes. Click-track cable endpoints
and estimates follow the selected musician positions; splitter marks follow their assigned listeners,
and the strings headphone amp sits at the audio hub. First and second
violins are shifted toward stage right from their original positions. The
first-violin desk is now the same distance from the conductor as the front
cello desk, with about 1.5 ft of chair-edge clearance to second violins. The
audio hub between the conductor
and orchestra is the room's two-tier utility cart, estimated at about 40 by 18 in
with a 33 in top shelf from the center panorama and oriented lengthwise toward the
orchestra. It holds the laptop, interface,
recorder and strings headphone amp. The winds amp and wireless transmitter sit
on the floor between the two wind rows, and the brass amp sits on the floor just in front of the
horn and tuba row (between the tuba and bassoon 2), so one long line-level lead runs from the cart to each. From
there, the flute/clarinet group, double reeds, horns and trumpets/trombones use
short extension-fed splitters, while flute 1, clarinet 1 and tuba take
individual runs. Four violins and the cellos each share an
extension-fed splitter from the strings amp. The conductor, second violin 2
(the stand partner, on the inside chair nearest the cart) and viola connect directly to it, with the conductor's own
cord confirmed long enough. Flute 4 joins the flute/clarinet splitter.
All five players share one channel and volume setting.
The plan reserves actual cables that fully reach each splitter, then assigns
the remaining extensions longest-first to the longest musician runs, without
assuming a headphone-cord length. Six of the 25 extensions feed splitters,
leaving 19 for 30 wired musicians. The 11 musicians without extensions need
headphone cords between 4.8 and 8.0 ft for the planned floor routing; the Click
Wiring view lists the exact cord requirements and cable buckets.
Direct diagonal cords can be shorter. The conductor's confirmed long cord is excluded.
The cart size is a photo estimate, not a verified equipment or access clearance.
Room rotation and translation preserve internal stage spacing while changing the
room outline, fixed equipment and power routes shown around it.

The nominal 36 by 58 ft room envelope comes from
[Bellevue's rental dimensions](https://bellevuewa.gov/sites/default/files/media/pdf_document/2022/CCC-Rental-Fees.pdf).
Feature positions and camera poses come from an approximate spherical fit of
community-room tour [image 1](https://kuula.co/share/hwmg4/collection/7DsZx) and
[image 5](https://kuula.co/share/hwm8B/collection/7DsZx), not a survey.
The viewer now uses only the center-room panorama (image 1), not the kitchen
perspective. Its 4096 by 2048 local copy is in
`public/crossroads` to avoid remote texture CORS failures. Saved kitchen-view
and schematic selections migrate to the photo-projected room and committed
layout. Older saves matching the former default presets migrate to the rear-wall
default, because the planner saved those presets even when no facing was selected.
Saved custom placements are preserved, and new choices persist across reloads.
The source tour remains
the attribution reference; public viewing does not establish redistribution
rights. Obtain permission before publicly redistributing the reference photo.

The projection is exact only from the source camera position. A single panorama cannot support correct depth occlusion. Use the separate movable room
to orbit and pan. Markers there show estimated feature spans,
not reconstructed walls, ceiling, counter volumes or a verified clear-floor plan.
Expect roughly 2-4 ft feature-position uncertainty plus unquantified scale error.
The 36 by 58 ft envelope is the scale anchor, not an independent measurement.

**Photo-projected room** (approximate) is a 2.5D middle ground. The same
center panorama is projected from the fitted tripod onto a low-poly proxy: a flat
floor, the walls on the nominal 36 by 58 ft envelope (with estimated exit alcoves at both ends), and
an **estimated butterfly ceiling**. The ceiling is not flat: two planes slope down
to a valley at the divider track, about 31.5 ft from the rear wall. The estimate is
about 14.5 ft at the valley, 23.5 ft at the rear wall and 20.4 ft at the window wall,
good to roughly 1.5 ft. It comes from tracing the wall/wood-ceiling junction along
both long walls in the center panorama and fitting a line to each half (the window
half fits cleanly; the rear half is noisier). See `roomCeiling` and
`ceilingHeightAt()` in `src/CrossroadsRoom.ts`. A shader takes the ray from the tripod to each surface
point, rotates it into the camera's optical frame with the same matrix as
`panoramaDirection()` (`roomToOpticalMatrix()` / `panoramaUV()` in
`src/CrossroadsRoom.ts`), and looks up the equirectangular pixel. From the tripod
it matches the 360 photo; elsewhere it is a visual aid, not a reconstruction.
Navigation matches the venue 3D flyaround (shared `src/FlightNavigation.ts`):
left-drag looks around from a fixed position, Shift/Ctrl/Command+left-drag or
right-drag pans, WASD flies along the view direction, Q/E move down/up at 8 ft per
second, and Shift raises that to 20 ft per second. Scroll out for a cutaway
(inward-facing walls hide the near side); the camera stays above the floor and
within 40 ft of the room. Home returns to the default view. Parallax is only plausible within a few feet of
the tripod: chairs, tables, the serving counter and the ceiling beams are baked
into the floor and walls, so they smear and slide as you move. Every surface shows the plain projected photo;
far, grazing or occluded areas are visibly stretched rather than tinted. The orchestra models, spacing,
footprint outline and exit study bands are the same as the other views.

**Rear exit alcove (photo estimate, about 1 ft).** The rear wall is not flat at the
kitchen-side corner: a red fin juts into the room beside the rear exit door, and the
door sits in a recess. `communityRoom.rearAlcove` and `roomOutline` in
`src/CrossroadsRoom.ts` model it, and the projected-room walls, floor, ceiling and
the model-view outline follow that outline. The values come from the center
panorama alone: bearings to the vertical edges (rear wall/fin corner, fin front
corner, door wall/kitchen-side corner) were intersected with the rear-wall and
kitchen-side planes, and floor-contact depths were cross-checked after a 5% range
correction that puts the rear and kitchen-side walls at 0. The fin's side face is
about 6.9 ft from the kitchen-side plane, the fin is about 0.9 ft wide and about
8.9 ft deep, and the door wall is about 6.8 ft out from the rear wall with the door
spanning roughly 0 to 4.4 ft. The folded 6 ft table leaning along the fin is a
consistency check: its near end lands 6.2 to 6.7 ft from the rear wall, as a 72 in
table set against the wall should. Expect about 1 ft of error in each value. A 3 ft
exit band sits in front of the recessed door, and `placementWarnings` flags when the
bounding footprint reaches the fin or that approach. A test checks that the modeled
edges land within 4 pixels of the traced columns in `hwmg4.jpg`.

**Window-end exit fin (photo estimate, several feet of uncertainty).** The center
panorama also shows a narrow fin between the glazed exit and the park windows.
Assuming its long side is perpendicular to the window wall, the rear corner's
bearing intersects the window plane about 10 ft from the serving-side wall.
Bearings to the front corners then give a fin about 0.7 ft thick, projecting
roughly 5.5 ft from the glass. The visible door-frame base suggests a wall
roughly 2.5 ft forward of the glass, with an approximately 3 ft door leaf
between x = 4.5 and 7.5 ft. That depth is less certain: chairs and shadows
obscure much of the floor contact. The estimate uses the same 5% floor-range
correction as the rear alcove. Camera position, image distortion and the nominal
room scale add uncertainty; none of these dimensions is surveyed.
`communityRoom.windowAlcove` and `roomOutline` model this rough shape. The
orange band covers the width of the recess and extends 6 ft from the estimated
door wall: a 3 ft study approach plus 3 ft for uncertain door position. It is
not a verified exit clearance and may not cover the full uncertainty.

Fit checks use the rotated orchestra bounding rectangle, not detailed object
collisions, playing clearances or audience seating. Exit study bands extend 3 ft
into the room with margins around the fitted door leaves, except for the extended
window-exit band above. They are visual prompts, not code-compliant exit
clearances or the full door assemblies.
The footprint and available clearances are approximate, especially near the
serving counter and exits. No orientation establishes safe occupancy or acoustic
suitability; there is no measured acoustic or noise model.

The **Stage** tab draws the estimated 36 by 58 ft room outline used by the 3D view.
It does not assert actual stage size, height, risers or access routes.
Audience planning, piece scenes and house lighting are omitted until confirmed.
A proposed microphone layout is shown in both Stage and 3D views,
but exact positions, heights, and input patch are not confirmed. A proposed
click-track map is shown on the Stage view (the subway map, cable key and checklist
live on the **Click Wiring** page); amp placement and cable lengths are
estimates from the schematic, not surveyed routes. Both views
share the same musician positions and instrument models:

- 2 first violins, 3 second violins, 1 viola, 4 cellos, 1 double bass
- 1 grand piano and 1 harp
- 4 flutes, 2 oboes, 3 clarinets, 2 bassoons
- 3 horns, 2 trumpets, 3 trombones, 1 tuba

That is 33 listed musicians, plus the percussionist and conductor.
The Crossroads conductor podium is a single 30-inch-square, 8-inch-tall box;
Meydenbauer retains its two-layer podium.
Strings use shared desks: first
violins face horizontally toward center, second violins face the conductor
with their third player directly behind the right-hand player of the pair (from the players' own view).
In the compact layout, that third second violin instead sits 3.7 ft behind the
gap between first violin 2 and second violin 1 (away from the conductor), the
closest spot keeping 1 ft chair clearance, so the violin hub stays compact.
At each Crossroads violin desk, player 1 is downstage of player 2. Second violin 2
(the stand partner) takes the inside chair nearest the audio cart, and second
violin 1 the outside chair.
In the original Crossroads plan, the first-violin desk center sits about 4 ft
from the conductor, and the front cello desk center sits about 5 ft away on the
other side. In the committed lengthwise layout, the first-violin and front
cello desk centers are both about 5.2 ft from the conductor. Second violins sit nearer center,
clear of the first violins; the viola sits upstage and toward stage right of
the front cello desk, centered in the space of a two-player desk.
Cellos face opposite the first violins, in two two-player
desks forming a 2×2 arrangement, with the bass centered about 5 ft behind the
back cello desk, facing the conductor. Winds form two straight rows (flutes/oboes, then
clarinets/bassoons), with the principal players flanking the conductor's center
line. Flute 4 extends the flute row outward, so the principals stay centered. The flute stands sit about 3 ft behind the back second violin, leaving
room for the wind mic stand. The harp sits toward center stage, outside the
outer flute player and upstage of the piano. The first two horns sit directly
behind the bassoons, with horn 1 nearest the tuba and horn 2 in the middle.
Horn 3 extends to horn 2's player-right. The remaining brass sits stage left,
turned about 15° toward the conductor as one block anchored on the tuba: the
tuba stand's player-right edge sits level with the horn stands. Clear seat-edge
gaps between the horns, tuba, and nearest trombone are approximately equal, with
the trombones extending from it along the same turned row. The two
trumpets sit behind them aimed through the gaps between the
trombones, keeping the
brass well clear of the string mics. The schematic also includes individual wind
and brass stands, a piano bench, an open piano lid and soundboard, and a bass stool.
The bass is not shown, but its placement reserves a 2.4 ft by 1.5 ft space in front
of the stool, slightly to the player's left. Its music stand sits ahead and to the
player's right, and its mic stand sits about 1 ft in front of that space with a
short boom aimed back at the f-holes.
Stage-right percussion forms a
compact L around a standing player who faces the conductor. The suspended cymbal
stays at the pivot, with bass drum next and crash cymbals farthest along the
rearward arm on the player's left. The bass drum's heads point across the arm,
so the batter head faces the player. The mark tree and triangle extend across the
front arm, perpendicular to the drums. The bass drum and
cymbals share Meydenbauer's models. One percussionist is included in the lineup. The Stage
view's right panel lists the proposed microphones as numbered inputs, with each stereo
pair taking two inputs, followed by direct inputs; numbering follows the plan order and is not a confirmed patch.
The committed layout adds a floor DI box for first violin 2's electric violin,
beside that player's chair, as the last input.
It appears on the map with the microphones under the "Mics & DI" layer.
The proposed mic layout includes a conductor stereo pair (the same spaced AKG C414
pair on an 8 ft stand used for the Meydenbauer overheads), first-desk string spots,
a bass spot, two mono wind booms, a brass stereo pair, a horn mic, a mono piano mic on a boom
from downstage over the open soundboard, a harp mic,
and a stage-right auxiliary-percussion spot on a stand in front of the instruments,
clear of the player's movement area. A 2.1 ft boom reaches back from the 6.5 ft pole
over the triangle and mark tree, with the mic aimed straight down. The crash cymbals
remain farther away and off axis, rather than behind the cardioid; the conductor
pair provides the main pickup for bass drum and crashes. Each wind boom is centered
between players 1 and 2 of the flutes or oboes, retaining focus on the principals
and the inner clarinets and bassoons behind them. Each uses a 5 ft pole and a short
angled boom ending 6 ft above the deck, without a stereo bar.
A separate cardioid room pair uses 17 cm capsule spacing and a 110° ORTF angle on
a 20 cm bar, 10 ft behind the main pair on the conductor's center line, at 8 ft high.
It faces the orchestra and moves with the orientation toggle without changing the
musicians' room placement. It feeds our own Zoom recorder, so it appears only in
3D and is left off the 2D mic plan and console input list. Its position and room
balance require an on-site check.
The main C414 model remains the existing spaced inward-facing pair, not coincident XY.
The horn mic is centered behind horn 2. The room and brass pairs each use a
separate stereo bar. The brass pair is centered on trombone 2, with its straight
upright stand 6.3 ft in front of the player. It has no boom, and its 20 cm
spacer bar is parallel to the turned brass row.
Both pencil mics sit 6 ft above the deck, aimed horizontally over the players'
heads along the trumpets' and trombones' facing axis.
These are planning marks, not a final production
patch or surveyed placement.
In the Crossroads 3D schematic, the wood-toned stage contrasts with the black
trumpet riser, which is 2 m wide by 1 m deep and raised 5.4 inches above the deck.
The trumpet chairs sit on the riser, and their music stands stand on the floor
just in front of it, raised to keep the same reading height and leave more room on the riser.
Venue definitions in `src/Venues.ts` hold stage tiers, plan outlines, available
features, and schematic musician rows, desks, and percussion positions. Both views reuse the procedural stage
builder; Meydenbauer retains its existing piece-specific production layouts
and room lighting bake.

### Crossroads click-track draft

The Stage plan assigns the three listed eight-channel headphone amps to strings,
winds, and brass. The current lengthwise layout keeps the interface and strings
amp on the audio cart at (-0.5, -49.5). The winds amp sits on the floor at the
center of the wind rows (-3, -60.5), between the two rows, and the brass amp sits
2.5 ft in front of the horn and tuba row (toward the conductor), centered across the brass,
halfway across the 5 ft gap between the tuba and bassoon 2. Both
positions are derived from the seats, so they follow layout changes. Where several players sit away
from an amp, a shared extension feed runs to a passive headphone splitter on the floor near them, and
those players plug assumed 10 ft cords into the splitter. This is a conditional
routing scenario, not a verified match to the confirmed listening sets. Players on a
splitter share one channel and volume level unless inline volume controls are
added. The six splitters are centered between their assigned players, so their
positions and cable estimates follow changes to the layout:

- Violin splitter (1-to-4): both first violins and second violins 1 and 3.
  Second violin 2, on the inside chair nearest the cart, keeps a direct output and its own volume.
- Cello splitter (1-to-4): all four cellos, between the front cello chairs.
- Flute/clarinet splitter (1-to-5): flutes 2, 3 and 4 and clarinets 2 and 3,
  between their two rows. Flute 1 and clarinet 1 retain direct amp outputs.
- Double-reed splitter (1-to-4): both oboes and both bassoons, between the rows.
- Horn splitter (1-to-3): all three horns.
- Trumpet/trombone splitter (1-to-5): both trumpets and all three trombones.

The conductor, second violin 2 and viola connect directly to separate strings-amp outputs.
The conductor's own cord is confirmed long enough, so no extension is counted for it.
The tuba connects directly to the brass amp.
All 31 wired listeners get a channel. With the transmitter feed, 13 of 24 amp
channels are used. Four LEKATO receivers are assigned: bass, piano, harp and
percussionist. RX 5 and RX 6 are spare.
Check reception and receiver batteries before use. The confirmed inventory is:

- 1 Focusrite Scarlett 2i2, 4th generation.
- 3 LZSIG eight-channel headphone amps.
- 1 wireless transmitter and 6 receivers.
- Stereo headphone extensions: 2 of 2 m, 15 of 6 ft and 8 of 10 ft.
- 7 passive 5-way splitters.
- 12 headphones with 1.2 m cords (about 3.94 ft).
- 15 earbuds with 1.2 m cords (about 3.94 ft).

Some musicians are expected to bring their own headphones. Check their connectors
and cord lengths before assigning routes.
The current six-hub layout uses 6 of the 7 owned 5-way splitters (violins,
cellos, flute/clarinet players, double reeds, horns and trumpets/trombones),
leaving 1 spare. No podium splitter is needed.
Confirm supported combined headphone impedance before using passive
output splitters; enough sockets alone does not establish a safe electrical load.
All wireless receivers carry the transmitter's same mix.

There is no source distributor. The Scarlett 2i2 feeds the amps directly:

- Headphone out to the strings amp: 1/4 in TRS stereo cable, amp in stereo mode.
- Line out 1 to the winds amp and line out 2 to the brass amp: 1/4 in TS mono
  cables, with each amp's MONO button on.
- Winds amp output 5 (1/8 in jack) to the LEKATO transmitter beside that amp:
  short 3.5 mm TRS stereo cable. Start that output's volume low.

The rear line outputs are balanced and carry only playback left (1) or right (2),
so put the same click on both channels. A TRS lead from a balanced output puts
opposite polarity in each ear and can cancel in mono mode; a TS plug avoids that.
The Monitor knob sets both line outs; the headphone knob sets the strings feed.
Confirm levels and amp switch settings before musicians plug in.

The strings feed is a short patch, estimated at 5 ft, because the strings amp
and interface share the cart. The line-level leads run out to the section amps:
about 15 ft to the winds amp and 25 ft to the brass amp (1.25 times the
straight-line distance, rounded up to 5 ft). Signal-cable inventory has not been reconfirmed; do not count
the previous invoice's cables as available. Inventory one USB-C data cable
for the 4th-generation 2i2 (plus a laptop-side adapter or suitable USB-A
cable if needed), one
1/4 in TRS stereo cable (about 5 ft), one 1/4 in TS mono cable of about 15 ft
for winds, one of about 25 ft for brass, and one short 3.5 mm stereo cable for the transmitter.
These are analog signal leads, not the listener extension inventory.
Actual clear cable routes may be longer; tape the two long leads along the floor
away from walkways.

Each headphone cord run is estimated as the drop from the listener's ears to the
floor (3.75 ft seated, 6 ft for the conductor standing on the 8 in podium, plus
5.4 in for the trumpet riser), plus 1.1 times the straight-line floor distance
for routing around chair legs, plus 1 ft of slack. Splitter feeds lie on the
floor, so they are 1.1 times the floor distance plus 0.5 ft. The latest layout's
shared feeds from each section's amp are:

| Floor hub | Amp | Feed estimate | Assigned extension |
| --- | --- | ---: | ---: |
| Violin | Strings (cart) | 8.4 ft | 10 ft |
| Cello | Strings (cart) | 9.9 ft | 10 ft |
| Flute/clarinet | Winds | 5.5 ft | 6 ft |
| Double-reed | Winds | 7.1 ft | 10 ft |
| Horn | Brass | 7.6 ft | 10 ft |
| Trumpet/trombone | Brass | 8.1 ft | 10 ft |

These are conservative floor routes, not minimum direct cord lengths.
For example, Clarinet 1 is only 2.9 ft horizontally from the winds amp.
The floor-route estimate is 8.0 ft because it adds the vertical rise and slack.
A direct diagonal cord is about 4.75 ft, or 5.75 ft with 1 ft of slack, assuming
an unobstructed path from the floor amp to the player's ears.

Flute/clarinet-hub listener runs are 7.5 or 9.0 ft; double-reed-hub runs are
8.0 ft, including the ear-to-floor drop and slack. Flute 4's 9.0 ft run from
the shared splitter receives a 10 ft extension in the longest-first allocation.
The principals' direct runs are 8.0 ft for flute 1 and clarinet 1. From the horn hub, horns 1, 2 and 3 run 8.1,
4.8 and 8.1 ft; from the trumpet/trombone hub, runs are 6.7 to 9.0 ft. The tuba
runs 7.5 ft directly from the brass amp. From the violin hub, runs are 8.7 and 6.6 ft for the
first violins 1 and 2, and 8.1 and 8.7 ft for second violins 1 and 3; second violin 2
runs 8.2 ft directly from the amp. The conductor's direct run is about 13.1 ft and uses their
confirmed long cord without an extension.
Extensions are allocated from the actual stock without assuming a headphone-cord
length. Shared feeds are served first, longest feed first, using the shortest
sufficient cable. Longer feeds can chain available extensions; any remaining
feed deficit is reported explicitly. Remaining cables go one per wired musician,
longest extension to longest listener run. Equal-length runs retain their plan order.
The conductor uses their confirmed long cord and takes no extension.

| Cable bucket | Owned | Splitter feeds | Musicians | Spare |
| --- | ---: | ---: | ---: | ---: |
| 10 ft | 8 | 5 | 3 | 0 |
| 2 m (about 6.56 ft) | 2 | 0 | 2 | 0 |
| 6 ft | 15 | 1 | 14 | 0 |

This leaves 11 of the 30 wired musicians without extensions. Their headphone
cords must cover the full estimated run:

| Headphone cord for planned floor route | Players without an extension |
| ---: | --- |
| 8.0 ft | Clarinet 1 |
| 7.5 ft | Flute 3, Clarinet 3, Tuba 1 |
| 7.4 ft | Cellos 1-4 |
| 6.7 ft | Trombone 2 |
| 6.6 ft | First violin 2 |
| 4.8 ft | Horn 2 |

This is a deficit of 11 individual extensions, not necessarily 11 purchases if
those players bring sufficiently long headphone cords. Assigned extensions leave
at most 2.7 ft for the headphone cord to cover in this layout, so a 1.2 m cord
reaches on those assigned runs. Earbud and BYO cord lengths remain unverified.
The connection checklist also reports each extended player's residual
floor-route headphone-cord requirement, rounded up to 0.1 ft. All allocations recalculate
when the venue layout changes; these tables describe the current compact layout.

The Click Wiring checklist lists each listener's amp channel, splitter, run estimate,
assigned extension and floor-route headphone cord. Measure the real route before
cutting or taping cables. Check whether a suitable stereo lead/adapter for the
LEKATO transmitter is included. Secure all cables away from walkways and access routes.

### Amp power

Each headphone amp has only a 1 m power cord. The center 360 photo clearly shows two
duplex receptacles low on the serving-counter face, about 27 ft and 38 ft from the rear
wall. The plate under the chair rail by the grand piano (exit wall, about 17 ft from the
rear wall) is treated as an outlet too; the plate at the divider pillar base may be a data
jack (`roomOutlets` in `src/CrossroadsRoom.ts`). Confirm every outlet on site. The Click
Wiring page's **Amp power** plan (`createAmpPowerPlan` in `src/ClickTrackPlan.ts`) maps
the amps into the room with the selected placement, and the Stage page's
**Amp power** layer (off by default) draws the same outlets, strips and cords over the stage plan.
For the default rear-wall facing, the audio hub strip uses the exit-wall chair-rail
outlet (about 24.6 ft) and the floor strip uses the window-end counter duplex
(about 24.8 ft). Both strips use 25 ft extensions.
For the park-facing option:

- Window-end counter outlet, 25 ft heavy-duty (14 AWG) extension cord, about 23.5 ft required
  including slack, to the audio hub strip on the cart. The strings amp, laptop charger and electric violin
  speaker amp plug in directly. Optionally, a 10 ft cord runs to a USB charger at the DJI pole base.
- Rear-end counter outlet, 25 ft extension cord, about 23 ft
  required including slack, to a floor strip between the winds and brass amps. The downstage
  shift makes this outlet nearer than the piano outlet. The strip sits midway between the amps, and a
  10 ft cord runs from it to each amp.

Runs use straight distance x 1.25 plus 1 ft slack, minus the amp's own cord, rounded up
to 10, 15, 25 or 50 ft. Each strip plugs directly into a wall receptacle; confirm available
sockets and circuit capacity on site. No strip feeds another strip and no
extension cord feeds another. Strict venues may object to a strip on an extension cord; a strip
with a built-in 25 ft cord avoids that. Tape cords flat or use cable ramps, keep exit doorways
clear, and cross audio leads at right angles.

## Website hosting

### GitHub Pages

The public planner is hosted at
https://redmondtechorchestra.org/stage/.
The GitHub Pages URL redirects to this inherited organization domain.
The GitHub Pages workflow deploys on pushes to `main`, and can also be run
manually in Actions. It installs the lockfile dependencies, runs lint, builds
with the base path provided by GitHub Pages, and publishes the resulting static
site. Repository Pages settings must use **GitHub Actions** as the build source.
Hash routes make each view directly linkable without server rewrites.
The planner's HTML includes `noindex, nofollow` for all views, asking search
engines not to index the planner or follow its links. This does not affect the
marketing site's other pages, and is not access control: the planner and its
repository remain public. Previously indexed pages may take time to disappear.
Do not block crawler access to the planner in `robots.txt`, since crawlers must
be able to read the `noindex` directive.

### Other hosting options

The planner is a static web app; no application server is required. Publish the
contents of `dist` to a static host with HTTPS.

- **Subdomain**, for example `plan.redmondtechorchestra.org`: run `npm run build`,
  deploy `dist` at the host root, and configure the subdomain's DNS and HTTPS
  through the hosting provider. This keeps deployment separate from the main site.
- **Subroute**, for example `redmondtechorchestra.org/meydenbauer/`: run
  `npm run build -- --base=/meydenbauer/` and serve `dist` at that path. The main
  website's host must support serving these static files, or proxying that path
  to a separate static host. Keep the trailing slash on the deployment URL.

The base option sets asset URLs, including the lazy-loaded 3D and stage views.
The view navigation uses hash routes (`#/audience`, `#/stage`, and `#/3d`), so
direct links, refreshes, and browser Back/Forward work on GitHub Pages without
a server routing fallback. The same top navigation is present in all three views.
Choose the final URL and hosting configuration before deploying; no DNS or
website changes are made by building the app.

Capacity and attendance planning remain available, but projected ticket revenue,
ticket pricing, and fee estimates are not included in the app.
Ticket-sale counts used for attendance planning are saved only in the visitor's
browser, not shared between visitors.

## View navigation

Use the top navigation's **Audience**, **Stage**, and **3D** titles to switch
views; these labels stay the same on every page and screen size.
Audience-category legends are omitted from the plan and venue to save space;
seat colors and attendance controls are unchanged.
The Attendance preview panel appears only on Auditorium plan. Production stage
plan and 3D venue use the freed space, while retaining the same attendance settings.
Seating-dimension controls are also confined to Auditorium plan. The 3D venue
always displays a full audience regardless of the plan's sales projection and
fills the window edge-to-edge below the top navigation.
Seating and attendance settings remain unchanged
when switching views. There is no Reset layout control.
Auditorium plan starts in **Full capacity** mode. **Sales projection** remains
available in Attendance preview, without changing saved ticket-sale counts.
Capacity totals appear in the right panel rather than being repeated above
the drawing.

All three views share a restrained panel style, consistent control sizing and
clear keyboard-focus indicators. The top navigation uses icon-labeled links
with a distinct active state and consistent icon spacing, without a product title.
View tabs stay left-aligned on every page, with page-specific header controls
on the right.
Compact stacked icons and labels keep the header to one row on phones.
Auditorium's layout-controls toggle lives in the header.
Attendance and capacity panels use the same light surfaces and simpler
typography as the production input list. The 3D view keeps its full-size canvas.
Camera, scene, house lighting and fullscreen controls dock in the top navigation
on wide screens. At tablet and phone widths, a **View controls** button opens
a compact panel; click outside or press Escape to close it. On phones the button
uses an icon with an accessible label.
In fullscreen the same controls move inside the 3D container as a floating
toolbar, with **Exit fullscreen** available directly. Exiting fullscreen,
including with Escape, returns them to the header. Moving the controls does not
recreate the renderer or reset the camera, selected scene or lighting level.

The 3D venue opens in **Bird's eye view** by default.
The 3D toolbar's **Camera angle** dropdown includes Overview, Bird's eye view (near the 31-foot ceiling
above the front audience seating), and shortcuts to the rear
and stage DJI cameras, plus the conductor-facing phone. Camera shortcuts use the same lens framing as clicking
their models. Hover, focus, or click **Navigation help** for mouse and keyboard
instructions instead of a full-width help bar.
View transitions smoothly interpolate position, rotation, and lens field of
view together; selecting another preset mid-transition starts from the current pose.

### Piece scenes

The **Scene** dropdown in the production stage plan and 3D venue switches
between **Barber** (the default layout), **Holst**, **Williams**, **Korngold**,
**Ravel**, and **Hisaishi**. The selection is shared
between these views, with the scene selector consistently at the right of
the top navigation. In 3D fullscreen it remains in the fullscreen controls.
A disabled **Intermission** entry separates Korngold
from Ravel in the dropdown. Changing scenes updates the stage without resetting the
3D camera or audience.

For Barber, the two first-desk first-violin chairs vacate their position near
the conductor. One fills the empty place beside the existing single player at
the back of the first-violin section, with that pair's stand recentered. The
other sits one row behind on the same 2-foot-8-inch apron, using the relocated
first-desk stand. The principal microphone (input 4) stays with the new front
desk nearest the conductor, rather than following the relocated chair. The
first-violin section microphone (input 9) and its aim point also move back one
player row (3 feet outward, following the section's slight stagger), keeping
the microphone between the third and fourth rows as in Hisaishi.
All other instruments,
chairs and stairs retain their Hisaishi positions.

First-half percussion uses common floor marks across Barber, Holst, Williams
and Korngold. Chimes stay at the back; horizontal glockenspiel, xylophone and
vibraphone share a downstage row. Crash cymbals fit in that same row
between the xylophone and vibraphone, on one fixed first-half mark.
This pre-sets the
Korngold mallet arrangement even when instruments are parked.
Barber percussion runs stage left to right across the rear 6-foot tier:
chimes, glockenspiel, xylophone, crash cymbals and vibraphone; snare;
32/29/26/23-inch timpani in an arc approximately centered; a second 29/26-inch timpani
pair parked front-to-back at a shared X mark; second snare; bass drum;
suspended cymbal; tam-tam; auxiliary table;
congas. Percussion microphones 24-27 remain at their Hisaishi positions.
The parked pair's narrower horizontal footprint lets the stage-right stations
move inward, with 6-inch footprint gaps. These closer marks remain shared
throughout the first half, including Holst when all six timpani are active.
Barber appears first in the scene dropdown. Only its primary 32/29/26/23-inch
timpani quartet is active; all other Barber percussion is parked. Parked
instruments remain in place, shown opaque gray in 3D and with pale fills,
dashed outlines and muted labels in 2D. Hover labels identify activity per scene.
Hisaishi percussion remains active, and microphone activity is unchanged.
Barber also includes a same-scale standing violin soloist on the cleared apron,
audience-left of the conductor, with a violin in playing position.
The violin rests on the soloist's left shoulder with its neck pointing toward
the conductor; the left hand supports the neck. The bow is intentionally omitted.
A dedicated pencil mic uses input 3, reserved for the soloist outside Barber.
Barber has 28 inputs including the speaking mic on input 28.
Its straight upright stand has no boom and sits forward and to the player's
left (audience-right of the player), with the capsule
below the violin, aimed upward and inward from approximately 22 inches away.
This below-instrument placement prioritizes live-concert sightlines. It is a
starting position for the audio engineer to adjust during sound check for tone,
feedback and player/bow clearance.

Holst uses Hisaishi's original violin seating and Barber's percussion layout,
but replaces the timpani groups with two trios ordered stage left to right:
32/26/23 inches, then 29/29/26 inches. These occupy the same overall timpani
area as two separate arcs, open toward their players upstage, with a 6-inch gap between
groups; stage-left percussion and microphones stay put. Barber's quartet uses the same
upstage-open arc shape as Hisaishi rather than a straight line.
For Holst, only the six timpani, stage-right snare, bass drum, suspended cymbal
and tam-tam are active; all other percussion is parked. The timpani
reconfigure and the inactive mallet-side snare parks beside the chimes:
the stage-right snare, bass drum, tam-tam, auxiliary table,
suspended cymbal and congas retain their Barber marks. The timpani keep the
6-inch gap between trios; the larger gap beside
the stage-right snare is intentional to avoid moving the other instruments.
Percussion microphones remain fixed.

Williams uses original violin seating and Barber's percussion positions,
including the four-drum timpani arc and separate two-drum group. Only the primary
four timpani are active, along with both snares, tam-tam, crash cymbals,
vibraphone, glockenspiel, suspended cymbal and auxiliary table. The other
percussion remains parked; microphone positions are unchanged.
Williams uses the same horizontal mallet row as the other first-half pieces;
its inactive xylophone stays on its performance mark rather than parking upstage.

Korngold uses original violin seating and the Barber four-drum timpani arc.
Active percussion, stage left to right, is tubular bells, glockenspiel,
xylophone, crash cymbals, vibraphone, the primary four timpani, stage-right
snare, bass drum, suspended cymbal, tam-tam, and auxiliary table. The suspended
cymbal retains its shared first-half mark between bass drum and tam-tam.
Extra timpani, the other snare and
congas remain parked. Microphones stay fixed; no soloist is present.
Korngold's glockenspiel, xylophone and vibraphone all run horizontally in one
downstage row, in that order from stage left to right, with crash cymbals
inserted between xylophone and vibraphone. The glockenspiel shifts 0.4 feet
and xylophone 0.9 feet toward stage left to make room. Modeled footprint gaps
beside the crash stand are only about 3 inches, not player-access aisles;
confirm actual frames, stand legs and playing clearance on site.
The chimes use their post-intermission mark (X 10.2, Z -79 feet) in every
scene, including Korngold, so they never need moving. This rear placement
supersedes their earlier stage-left position in the listed order.
The straight row avoids the extra
front-to-back footprint of angled mallet keyboards; player access and working
clearances still need confirmation on site.

### Percussion changeovers

Both halves use a shared percussion-row baseline of Z -75.5 feet for bass
drum, snares, tam-tam, auxiliary table and congas, avoiding a front-to-back
reset at intermission. All percussion except chimes is set back 1.5 feet
from the previous forward layout, leaving more room for fixed zone-mic stands.
Both mallet rows are at Z -75.2 feet, with first-half crash cymbals at
X 14.1 on that same baseline. The stage-left snare sits between the
32-inch timpano and vibraphone at X 6.1, Z -75.2 feet, in line with the
mallets for Barber, Williams and Korngold. In Holst/Mars, it parks at
X 6.1, Z -79 feet beside the tubular bells to clear the wider timpani setup.
The timpani arcs start at Z -75.6 feet in both halves.
The parked spare pair stays front-to-back and within the rear tier.
Chimes remain fixed at X 10.2, Z -79 feet.
Horizontal placement and activity remain
piece-specific as described below.

In every four-timpani setup, the midpoint of the gap between the facing rims
of the 29-inch and 26-inch drums is on the stage centerline. The whole quartet
shifts together, preserving its arc. Holst's two-trio arrangement is unchanged.
The Ravel/Hisaishi stage-right row is spaced from the centered quartet,
preserving instrument order and matching marks between those two pieces.

- **Barber to Holst:** reconfigure the six timpani into two trios and park
  the mallet-side snare beside the chimes; all other percussion stays put.
- **Holst to Williams:** restore the primary timpani quartet and parked spare
  pair and return the mallet-side snare to the mallet row; all other percussion stays put.
- **Williams to Korngold:** no percussion movement; only activity changes.
- **Intermission:** reset to the Ravel/Hisaishi layout and remove the spare
  two timpani and second snare. This is the only bass-drum move.
- **Ravel to Hisaishi:** no percussion movement; only activity changes.

These are illustrative instrument footprints, not certified working aisles.
Confirm player access, instrument transport paths and rail clearance on site.

Ravel and Hisaishi are after intermission: their spare two timpani and second
snare are removed from the stage entirely, not merely marked parked. Their
stage-right percussion closes toward the primary timpani with reduced gaps,
preserving instrument order.
Both scenes use a single horizontal mallet row: glockenspiel, xylophone,
bowls and vibraphone from stage left to right, with chimes behind.
They share identical marks so no percussion moves between Ravel and Hisaishi.
Ravel uses Hisaishi's original violin seating and percussion arrangement, with
only glockenspiel, bowls, the primary four timpani, snare, crash cymbals, bass
drum and auxiliary table active in that stage-left-to-right order. Other
percussion remains parked. Microphones stay fixed.

## 2D room details

The 2D plan and PNG export include a plan-derived upper-left wall cutout,
upper-left double doors, four outward-swinging rear double-door sets, a large
left-wall garage door shown flush with the wall using tick marks. The rear tech booth has
two desk stations and a separate camera position. Unlabeled dimensions and
positions are approximate interpretations of the supplied floor plan.
These room details and seating proportions are also reflected in the 3D preview.
The door behind the stage and stage stairs are intentionally omitted from the
audience-facing 2D plan.
The 2D stage is a single outline: a 48-foot-wide body for the rear 32 feet
and a 54-foot-wide front apron for the final 8 feet, with no height-tier divisions.
Stage dimensions and the garage-door text label are hidden in 2D and PNG exports.
The camera position is centered on the stage, with the tech booth to its left;
both are clear of the rear doors.
The back row of the left section omits the three rightmost chairs for tech
booth clearance, reflected in the plan, PNG export, 3D view, and capacity totals.
The combined tech-and-camera footprint is 24 by 8 feet: 18 feet for the two
tech desk stations and 6 feet for the camera, with no gap between them.
The stage is offset 2 feet 3 inches from the rear wall. Default 2D seating uses
a 3.25-foot row pitch and at least 8 feet of clearance from the stage apron to the
front chair edges within its width. The tech booth depicts two desks with chairs.
Clearances change when users customize seating dimensions.

## Production 2D stage view

Select **Stage** for a stage-only crew plan. It shares the procedural layout
with the 3D scene and shows musician chairs and facing directions,
instrument footprints, stage tiers, and numbered microphone bases with boom/
capsule positions. An adjacent input patch list labels channels 1-28, including
the stereo keyboard DIs and speaking mic. Input 3 is reserved outside Barber.
The map's layer controls independently show or hide musicians and their
instruments, microphones and DI boxes ("Mics & DI"), cameras (the stage DJI pole and,
at Crossroads, the main camera and table and brass phones), and, at Crossroads, click wiring and its equipment
markers. Only musicians and Mics & DI are shown by default; cameras, click wiring and
amp power are hidden. Stage structures and the audio cart stay visible for context. Layer
choices last while switching views; the sidebar and 3D view are unaffected.
Camera markers share a blue symbol and match the positions and labels in the 3D camera menu.
The default names are Stage DJI, Main cam (rear wall), Rear phone (glass), and
Brass cam (tripod). When facing the park, the last three become Rear camera (by glass),
Rear-wall table phone, and Kitchen sill phone (brass).
At Crossroads, every filter state uses the same nominal 36 by 58 ft room outline,
including the rear-exit recess, registered to the 3D layout. The old placeholder deck
rectangle is not drawn. The full room stays in frame and the audience label sits
outside the window-side boundary, regardless of which layers are visible.
The audience-facing **Audience** view remains unchanged.
The top view places the audience below and stage right on the left.
Dimension labels, the introductory orientation sentence and footer legend are omitted from
the drawing; tier boundaries and stair-direction arrows remain visible.
The stage drawing fills a dedicated panel directly below the navigation.
The shared scene selector sits at the right of the navigation in stage-plan
and 3D views. Input totals remain in the patch panel, without a separate
input-count toolbar above the drawing.
The input patch uses channel badges, a fixed summary header and an independently
scrolling, keyboard-focusable list. On narrow screens the list sits below the
drawing and the page scrolls normally, keeping the full patch accessible.
Instrument footprints and microphone placement remain illustrative.
Production 2D and 3D include schematic stage-left stairs beside the harps,
ascending inward to the 5-foot tier, with an opening in the side railing.
This staircase has a 9-foot-2-inch run, 3-foot width, and ten 6-inch rises.
An additional staircase on the same side reaches the rearmost row of 6-foot
panels, centered 16 feet upstage of the existing stairs, with its own railing
opening. It has an 11-foot run, 3-foot width, and twelve 6-inch rises.
Both rear side-railing openings match the 3-foot stair width.
The frontmost 2-foot-8-inch apron has stairs on both sides, each 2 feet wide
with a 5-foot-6-inch run and six equal 5-1/3-inch rises.
The 32-inch apron has no railings.
All stairs use 11-inch tread depths. The tread depth and rear stair width
follow the published dimensions of [Wenger's Adjustable Height Stairway](https://shop.wengercorp.com/education/adjustable-height-stairway.html);
riser counts and runs remain modeling assumptions, not a verified Wenger
configuration or venue specification. Apron widths remain schematic.
These are not construction or code-compliance designs; confirm actual stairs,
landings and handrails with the venue.
Music stands are hidden in the production 2D view to reduce clutter; they remain
visible in 3D. Instrument bounds are projected into stage-local coordinates so
keyboards and percussion align with the same tiers as their 3D counterparts.
Both keyboards place black keys at the far edge of the white key bed, away
from the player's bench, with no white strip behind them.

## 3D microphone and navigation details

### Input channel numbering

The stage plan and 3D microphone and keyboard hover labels use this patch order.
Labels contain only source names; microphone techniques and setup guidance
remain in the placement notes below. The patch is fixed across all scenes:
input 3 is reserved outside Barber, and speech stays on input 28.
The 88-key instrument is assigned to piano; the 49-key instrument to keyboard.
Stereo inputs are listed left then right.

| Input | Source |
| --- | --- |
| 1-2 | Overheads L/R |
| 3 | Violin soloist |
| 4 | Violin 1 principal |
| 5 | Violin 2 principal |
| 6 | Viola principal |
| 7 | Cello principal |
| 8 | Bass principal |
| 9 | Violin 1 section |
| 10 | Violin 2 section |
| 11 | Viola / cello |
| 12-13 | Piano L/R |
| 14-15 | Keyboard L/R |
| 16 | Harp 1 |
| 17 | Harp 2 |
| 18 | Flutes / clarinets |
| 19 | Oboes / bassoons |
| 20 | Horns |
| 21 | Trumpets |
| 22 | Trombones |
| 23 | Tuba |
| 24-27 | Percussion 1-4 |
| 28 | Speech |

In Holst, input 23 is labeled **Tuba / euphonium** for the shared source.

Total: 23 microphones on 22 stands plus 4 DI channels = 27 console inputs
(input 3 is unused outside Barber). Barber adds its soloist mic and stand
for 28 console inputs.
The DI assignments label the existing instruments; separate DI boxes are not modeled.

### Microphone placement

Stage microphones are supported by tripod stands and visible poles/booms.
An SM58-style handheld speaking mic, with a black body and rounded silver
grille, rests on a straight stand 2 feet to the conductor's left of the music
stand (audience-left). It is available for pickup in every scene; a storage
box is not modeled. Input 28 stays assigned to speech in all scenes.
The main pair depicts side-address AKG C414 cardioids spaced horizontally
1 foot apart, each aimed 45 degrees inward across the orchestra by rotating
around the vertical axis. This is a spaced inward-facing crossed pair, not
coincident XY or outward-facing ORTF. Both bodies stand upright, with the black
body below the gray grille and no tilt. The active grille fronts define the
aiming directions.
Its stand rests directly on the stage behind the conductor, placing the pair
8 feet above the local stage deck, with no microphone riser.

First-desk violin and viola pencil mics extend above each string desk and angle
back toward the instruments, not the score. The principal cello mic (input 7)
sits close to the principal music stand, approximately 8 inches in front of its
upright toward the conductor, clear of the chairs. Its capsule is approximately 2 feet above the deck,
aimed back toward the players' instrument area. Input 8 sits 3.5 feet inward
(toward the conductor) from the midpoint of the two downstage bass stools,
clear of the space between them. Its low stand places the capsule approximately
2 feet above the deck, aimed back toward the stools and their shared instrument area.
Booms approach from in front along the desk's facing
direction rather than across it. First violins and cellos sit 9 inches farther
outward from the conductor, with their desks moving together to leave mic space.
The first-violin section mic remains directional. The former second-violin
section mic is a shared violin omni, with another shared omni between violas and
cellos. Both shared omnis (inputs 10 and 11) stand on the 4-foot platform at the
same stand height. Input 10 sits horizontally between second-violin rows 3
and 4 at X -13.6 feet, brought downstage to Z -48.8 feet in front of the
chairs, analogous to input 9's front-of-section placement.
Input 11 retains its existing position.
These are recording/blend channels and cautious PA trials, not a promise
of equal section coverage or sufficient gain before feedback.
Two high wind mics reach over and aim down at the midpoint between the shifted
front and rear wind rows. Each harp retains a close condenser.
Four brass mics cover horns, trumpets, trombones and tuba independently.
The horn mic sits behind the rear horn row, aiming downstage toward the bells;
both horn rows are shifted 1 foot stage-right and each chair faces the conductor,
with individual music stands following the new orientation. The horn mic follows
the shifted section and aims at an estimated rear-row bell area.
Trumpet and trombone mics use straight upright stands without booms, with
capsules approximately 5 feet above the lower, 5-foot wind deck, preserving
their previous absolute height of 10 feet above the room floor.
Their bases sit at Z -63.2 feet, fully downstage of the step at Z -64.
The rear winds and their stands move 6 inches downstage, reducing wind-row
spacing to 3.1 feet. Trumpet, trombone and tuba chairs and stands also move
6 inches downstage, to Z -67.85 feet; the shared tuba/euphonium mic follows
those players on the 6-foot tier. Horns and percussion mics stay unchanged.
This is a trial layout, not confirmed player or instrument clearance.
Check actual stand-foot clearance,
percussion access, trombone slide space, balance and feedback at sound check;
the schematic does not establish a safe rigging or placement margin.
The tuba chair aligns with the trumpet/trombone row. Input 23 sits between
the tuba and fourth trombone chair, above the estimated upward-facing bells
and aimed down between them. In Holst, the fourth trombonist doubles on
euphonium and shares this microphone with tuba.
Instrument bodies are not modeled, so bell positions are illustrative and must
be adjusted to actual players and instruments during rehearsal.
Four separate percussion zone mics cover the rear instruments.
Inputs 24-27 use identical stand positions, heights and aim in every scene:
stage-right percussion, inner-right percussion/second timpani, central timpani,
and mallets respectively. Bases sit at Z -71 feet and X -18, -6, 6 and 18
feet, equally spaced at 12-foot intervals in the diagram, with poles 6 feet
above the deck and short 6-inch upstage booms. Audio engineers will refine
placement and aim on the day.
The first three aim toward Z -75.5 feet; the mallet mic aims toward
X 16, Z -73.5 feet. Its aim remains fixed; audition coverage of the
aligned mallet rows during rehearsal.
These broad zones deliberately avoid following individual instruments.
Greater distance also increases room/brass spill; one mallet mic may not
give uniform coverage across the full row. Confirm balance, feedback margin
and whether another mallet mic is needed during rehearsal.
These placements are flexible rehearsal starting points; use only needed
channels in the PA and check coverage, spill and phase.
Polar-pattern choices are described by hover labels/metadata, not simulated
acoustic pickup. Heights are relative to the supporting stage tier unless noted;
placement is illustrative, not an acoustic analysis.

Click or Tab-focus the 3D canvas to use WASD flight navigation: W/S move along
the view direction, A/D strafe, Q/E move down/up at 30 feet per second, and Shift
increases speed to 80 feet per second.
Left-drag looks around from a fixed camera position rather than orbiting a
distant target. Pitch is limited just short of straight up/down to avoid flips.
The cursor hides during an aiming drag and returns on release, cancellation,
or focus loss.
Shift+left-drag or right-drag pans with the cursor visible; scrolling zooms.
Ctrl/Command+left-drag also pans. The modifier is checked when the drag begins.
WASD/QE moves through the room.
A click without dragging still selects a seat or camera. Flight keys and
look gestures clear when focus is lost.
All camera movement, including look, pan, zoom, flight, and preset/seat
transitions, stays inside the room with a six-inch margin from the floor,
31-foot ceiling, and walls, including the upper-left cutout. Doors do not
permit camera travel outside. Overview uses an interior elevated rear-corner
position with a 65-degree field of view rather than an exterior room view.
These limits follow the room shell, not furniture or stage collisions.
In development only, the compact bottom-left coordinate guide shows red X, green Y, and blue Z arrows
that follow the camera orientation, without text labels or a room-size badge.
The guide is omitted from production builds.

The 3D stage and orchestra move together by 2 feet 3 inches from the upstage
wall. Audience rows use the 2D row pitch and section clearances, including
rearward-aligned center blocks. The room has the same upper-left cutout,
flush garage door, closed double doors, and adjoining tech/camera area.
Rear door swing direction is shown outward in 2D; 3D renders the doors closed.
The tech area uses desk and chair geometry rather than an opaque booth block.
Two short suspended lighting trusses sit above the front/middle audience break,
one on either side of center, matching the approximate overhead locations in
the supplied plan. Each carries four modeled fixtures aimed in overlapping warm
front and rear stage washes. These spotlights replace the global sun light.
The floor, opaque walls, doors and ceiling use baked indirect lightmaps with
three diffuse bounces, calculated on a roughly four-foot patch grid. The bake
includes the stepped room footprint and stage tiers as static reflectors and
occluders. Fixed FOH/stage-baseline light and the additional house-light output
are baked separately; the House lights slider mixes these contributions
without rebaking. Direct lights remain live, and a very small constant ambient
fill keeps navigation readable. Room outlines also dim with the house lights.
The FOH stage wash remains independent.
Four fixtures cast shadows.

Run `npm run bake:lighting` with Node.js 24+ after changing the static room,
stage tiers, or light layout/output. The deterministic CPU radiosity bake is
saved in `src/room-lighting-bake.json`; rendering only samples small lightmaps,
so no real-time GI pass or WebGPU migration is required. Run
`npm run test:lighting` to check the bake and dimmer composition.
Furniture, players, instruments and audience are deliberately excluded from
the bake so scene and attendance changes cannot leave baked-in chair shadows.
Those objects retain direct lighting and the minimal ambient fill; they do not
receive the room's baked bounce light. Specular interreflection, detailed
contact shadows and dynamic-object GI are not modeled. This is a soft-light
visualization, not a calibrated photometric or safety assessment.

Nine stage ceiling fixtures cover rear percussion, middle tiers, and the apron,
with three fixtures across each of three rows. They retain a baseline wash
at 0% and brighten to full output with the House lights slider.
Audience ceiling fixtures start at a dimmed wash (15% of their full house-light output). Fifteen audience
fixtures cover five rows from the front seating to the rear, with three fixtures
across each row. Stage and audience ceiling fixtures reach the same per-fixture
output at 100% to provide a bright house-light setting. Visible diffusers
reflect the same bright-stage/dim-house distinction. These additional downlights
do not cast shadows, to limit rendering cost, and apply to every piece scene.
Ceiling fixture locations and dimming levels are schematic, not venue specifications.
The 3D toolbar's **House lights** slider adjusts stage and audience ceiling-light
output and diffuser glow from 0 to 100%, starting at 15%. The front-of-house
stage wash is unaffected.
The level stays unchanged when switching piece scenes; 0% leaves ambient fill
and stage spill in place rather than making the entire audience area black.
Wheelchair floor markers use lit, shadow-receiving materials so they dim and
brighten with the room instead of remaining self-lit.
Stage ceiling coverage and output emphasize visibility of percussion and
instruments without increasing global exposure or the default audience wash.
Truss lengths, 27-foot trim height, fixture count, beam angles and output are
illustrative, not a surveyed rigging plan or a calibrated photometric simulation.
The combined 24-by-8-foot tech/camera platform is 3 feet high, with all desks,
chairs and camera equipment elevated together.
The production stage plan and 3D scene also include a compact DJI-style camera
on a slim upright pole at the center of the 4-foot tier, with its lens 6 feet
above the deck, facing the center winds and tilted 15 degrees upward.
The pole is a schematic mount, not a specified freestanding support design.
The same mount holds a landscape phone 3 inches below the DJI, facing the
opposite direction and aimed at the conductor's upper body. **Conductor phone**
selects its view; the phone model is also clickable. Its lens assumes a
26mm full-frame-equivalent main camera, pending the actual phone/lens choice.
Click the rear tech or onstage camera in 3D to transition
to its lens position. Camera views assume 16:9 video
with full-frame-equivalent lenses: rear tech 85mm for tighter stage framing. The onstage camera
uses an approximate 120-degree horizontal ultra-wide field of view.
A white frame and shaded outside region indicate approximate recorded framing.
Projection uses a 36mm-wide equivalent sensor cropped to 16:9, adapting to the
viewport so the frame retains the chosen lens field of view on resize.
These are rectilinear planning assumptions, not calibrated physical lenses,
sensor modes, or a simulation of DJI fisheye distortion and stabilization crops.
Overview returns to the room view; flight navigation exits the camera-view label.

Audience chairs include four floor-reaching legs that follow each chair's
orientation and occupancy opacity. Legs support the same seat-view selection
as the cushions and backs; wheelchair spaces remain floor markers.

The orchestra layout includes approximate 42-inch-high railings along the outer
sides of the 4-, 5-, and 6-foot tiers and the back of the stage. The 32-inch
apron is unrailed; the downstage front and internal tier edges remain open.
Winds, brass, and basses each have an individual music stand; other
strings share stands by desk. Bass stands face inward toward the conductor.
Violas have four pairs of chairs, each with a shared stand centered on the pair.
The trial viola and second-violin layout puts two players at the front facing
more upstage, with a more horizontal chair pair, followed by four players
on two desks arcing around the conductor.
The second-row arcs meet near center stage, leaving a narrow gap around the
DJI/phone camera rig rather than spreading the inner desks toward the outside.
Within each second-row arc, the outer chair is farther downstage and the
inner chair farther upstage toward the flute row. This approximates the sweep
from the first-violin side toward the winds while keeping desk partners on
the same 4-foot platform, rather than crossing tier edges.
The first two rows of both sections are shifted 9 inches upstage together,
preserving their chair angles and spacing. The rearmost modeled chair edges
remain about 5 inches downstage of the step to the wind platform.
Principal mic bases 5 and 6 sit at least 9 inches upstage of the platform's
downstage edge, keeping their modeled tripod feet on the deck. Their booms
compensate for the base setback so capsule positions and aim stay unchanged.
Remaining desks retain pairs in a side-facing arrangement, brought inward
to follow the accepted front two rows. Their front chair centers align in
depth with the outermost second-row chair ("1"). The outer single
second violin sits on the front chair line, like the outer first violin,
rather than the rear line. Second-violin rows 4-6 then
sit 6 inches farther upstage to better match the first-violin alignment;
their shared and individual stands follow. Third desks retain enough
sideways separation to avoid modeled stand/chair overlaps. Second-violin
rows 4, 5, and 6 sit halfway between their earlier compact positions and
exact left-to-right alignment with standard first-violin rows 5, 6, and 7
respectively, without changing their depths. These marks also stay fixed
in Barber, where the first-violin layout has a separate relocation.
The first two
rows and keyboard positions are unchanged by this outer-desk adjustment.
Totals remain eight violas and thirteen second
violins (including the outer single). Shared stands and principal spot mics
follow their desks; keyboard positions are unchanged. This layout applies
to every piece and needs player/bow clearance confirmation in rehearsal.
The unpaired outermost first violin and second violin players each have
a stand directly in front of their remaining chair rather than at a desk midpoint.
Bass stools sit 2.6 feet outward from their individual stand centers.
Brass chairs use 2.5-foot horizontal center spacing, with individual stands
aligned to each player and the rear horns staggered behind the front row.
Flutes, oboes, and clarinets also use 2.5-foot horizontal center spacing;
bassoons retain their 3-foot spacing.
Wind and brass chair centers follow straight row baselines without an automatic
rearward offset at the outer seats. Horn chairs still turn individually toward
the conductor; their row centers remain aligned with the rest of the front brass.
The front wind row retains its 12-inch setback; the rear row now has a
6-inch setback to make room for the lower-tier brass mic bases.
See the microphone placement notes for the trial brass positions.
The seating setbacks preserve microphone tripod positions; subsequent mic
revisions change aiming and wind boom reach. Stored rear percussion stays in place.
Both harps sit farther inward toward the winds, away from the stage-left
staircase: the inner harp moves 1 foot inward and the outer harp 1 foot 4 inches.
Their chairs, facing directions and close microphones follow the instruments
in every scene. Confirm the full player, instrument, cable and stair-access
clearances with the venue before setting up.
Harp strings extend to the bottom frame. Each harp's taller side points toward
the conductor, with a chair behind the shorter side facing toward the taller side
and the instrument on the player's right.
These models are planning illustrations, not a safety or code-compliance assessment.

Rear-tier percussion runs from stage left (+X) to stage right (-X):
glockenspiel, xylophone, a table with six small banchan bowls in a 3-by-2 grid,
vibraphone, four active timpani (32, 29, 26, and 23 inches), snare drum, 20-inch
tam-tam, hi-hat, crash cymbals on a stand, bass drum, auxiliary table, toms,
suspended cymbal, and congas. Active stage-right stations from snare through
congas share a single Z baseline; the congas sit side-by-side along X.
These stations are spaced with equal X footprint gaps from the active timpani
to the inside of the stage-right railing.
Both percussion tabletops measure 18 by 12 inches; the six bowls retain a 3-by-2 grid.
Instrument dimensions and clearances are approximate.
X-aligned tubular bells, two spare timpani (29 and 26 inches), and a spare snare
are stored along the back of the stage, separate from the active percussion.
Two mallet-player stations form right-angle layouts: the Z-aligned vibraphone
with the X-aligned bowl table near its downstage end, and the Z-aligned xylophone
with the X-aligned glockenspiel near its downstage end, toward the conductor.
Players stand inside the L facing downstage. Small gaps separate the
instruments at each corner. The four active timpani form a deeper 45-degree
touching-rim curve with an open playing side upstage.
The three concert toms form a smaller 45-degree wrap, also open upstage, with
individual supports beneath the drums.
