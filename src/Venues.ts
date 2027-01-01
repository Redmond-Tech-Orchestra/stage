import { redmondDeckHeight, redmondHall, redmondStageOutline } from './RedmondHall.ts'
import type { RedmondStageScene } from './StageProgram.ts'

export type VenueId = 'meydenbauer' | 'crossroads' | 'rehearsal' | 'redmond'
export type OrchestraSection = 'First violins' | 'Second violins' | 'Violas' | 'Cellos'
  | 'Basses' | 'Flutes' | 'Oboes' | 'Clarinets' | 'Bassoons' | 'Horns'
  | 'Trumpets' | 'Trombones' | 'Tuba'

export type StageTier = { width: number; depth: number; height: number; z: number }
// A rotated row turns about its pivot; positive angles bring the stage-left (+x) end downstage.
export type RowRotation = { angle: number; pivotX: number; pivotZ: number }
export type MusicianRow = {
  section: OrchestraSection
  xs: number[]
  z: number
  faceConductor?: boolean
  rotation?: RowRotation
}
export type MusicianGroup = {
  x: number
  z: number
  angle: number
  members: { section: OrchestraSection; xOffset: number; zOffset: number }[]
}
type DeskPlayers = { players: 1 | 2 }
export type MusicianDesk = {
  section: OrchestraSection
  x: number
  z: number
  yaw?: number
  // Numbers the desk's chairs in reverse, for example to seat the stand partner (player 2) on the inside.
  reverseSeatNumbers?: boolean
  // Seats we hope to fill but have no players for yet. They are drawn but not in the headcount.
  tentative?: boolean
} & DeskPlayers
export type VenueDefinition = {
  id: VenueId
  name: string
  audience: boolean
  pieceScenes: boolean
  schematic: boolean
  tiers: StageTier[]
  planOutline: string
  // A shaped deck at the first tier's height, replacing its rectangle.
  floorOutline?: { x: number; z: number }[]
  conductor?: { x: number; z: number }
  musicianRows: MusicianRow[]
  musicianGroups: MusicianGroup[]
  musicianDesks: MusicianDesk[]
  // Yaw turns the tail from +z; the default π/2 points it toward stage left.
  grandPianos: { x: number; z: number; yaw?: number }[]
  harps: { x: number; z: number }[]
  audioHub?: { x: number; z: number; width: number; depth: number }
  // Floor DI boxes for instruments with a line output, each taking one console input.
  directInputs?: { name: string; label: string; x: number; z: number }[]
  percussion: ({
    x: number
    z: number
    yaw?: number
    activeIn?: readonly RedmondStageScene[]
    details?: string
  } & (
    | { instrument: 'Triangle' | 'Mark tree' | 'Bass drum' | 'Crash cymbals' | 'Suspended cymbal'
      | 'Ride cymbal with chain' | 'Snare drum' | 'Tam-tam' | 'Xylophone' }
    | { instrument: 'Auxiliary percussion table'; station?: PercussionStation }
    | { instrument: 'Timpani'; diameterInches: number }
  ))[]
}

export type PercussionStation = { name: string; width: number; depth: number; contents: string[] }

// Floor space a seated double bass occupies, in feet relative to the stool:
// centered ahead of the player and slightly to their left, including endpin and bowing room.
export const doubleBassSpace = { forward: 1.2, right: -0.2, width: 2.4, depth: 1.5 }
export const stageConductor = { x: 0, z: -44 }

// The suspended cymbal pivots the L: small instruments across the front,
// then bass drum and crash cymbals extending rearward on the player's left.
const crossroadsPercussionSetup = (player: { x: number; z: number }): VenueDefinition['percussion'] => {
  const yaw = Math.atan2(player.x - stageConductor.x, player.z - stageConductor.z)
  const mark = (forward: number, left: number) => ({
    x: player.x - Math.sin(yaw) * forward + Math.cos(yaw) * -left,
    z: player.z - Math.cos(yaw) * forward - Math.sin(yaw) * -left,
  })
  return [
    // Heads point across the arm, so the batter head faces the player and the shell faces the spot mic.
    { instrument: 'Bass drum', ...mark(-0.4, 1.7), yaw },
    { instrument: 'Crash cymbals', ...mark(-2.8, 1.7), yaw },
    { instrument: 'Suspended cymbal', ...mark(2.2, 1.7), yaw },
    { instrument: 'Mark tree', ...mark(2.2, -0.6), yaw },
    { instrument: 'Triangle', ...mark(2.2, -2.7), yaw },
  ]
}
// Turns a grand piano so its tail points at the conductor and the pianist faces them.
const pianoFacingConductor = (x: number, z: number) => ({
  x, z, yaw: Math.atan2(stageConductor.x - x, stageConductor.z - z),
})

// Align the tuba stand's player-right edge with the horn stands and equalize the clear seat-edge gaps.
const crossroadsBrassPosition = { x: 7.657, z: -67.773 }
const crossroadsBrassAngle = 15 * Math.PI / 180
const crossroadsTrumpetRotation: RowRotation = {
  angle: crossroadsBrassAngle,
  pivotX: crossroadsBrassPosition.x,
  pivotZ: crossroadsBrassPosition.z,
}

export const timpaniRimThickness = 0.07

export const touchingTimpaniArc = (firstZ: number) => {
  const diameters = [32, 29, 26, 23]
  const radii = diameters.map((diameter) => diameter / 24 + timpaniRimThickness)
  let x = 0
  let z = firstZ
  const drums = diameters.map((diameterInches, index) => {
    if (index > 0) {
      // The outside drums wrap back toward the player at 45 degrees.
      const angle = Math.PI / 4 * (2 - index)
      const distance = radii[index - 1] + radii[index]
      x -= distance * Math.cos(angle)
      z += distance * Math.sin(angle)
    }
    return { diameterInches, x, z }
  })
  const center = drums[1].x - radii[1]
  return drums.map((drum) => ({ ...drum, x: drum.x - center }))
}

type RehearsalDesk = [section: OrchestraSection, players?: DeskPlayers['players'], tentative?: true]
// Each string row is a U: straight back from the front edge at the row's across distance, then
// a true half circle around the conductor, reaching the given depth on the center line.
export type RehearsalArc = { across: number; deep: number }
// The rehearsal room and Redmond High School share the arc seating. Each fits it to its own stage.
type ArcLayout = {
  front: number
  conductor: { x: number; z: number }
  arcs: RehearsalArc[]
  // Per-row caps on the gap between desks, packing a row's desks toward its outside ends.
  rowMaxDeskGap?: (number | undefined)[]
  bassAlong: number[]
  // Shifts the winds, brass and harp from their rehearsal-room positions.
  ahead: number
}
const rehearsalArcCenter = ({ across, deep }: RehearsalArc) => deep - across
// A point on a row, a given distance along it from the front edge, facing the circle's center.
const rehearsalArcAlong = (layout: ArcLayout, arc: RehearsalArc, side: -1 | 1, along: number) => {
  const center = rehearsalArcCenter(arc)
  if (along <= center) return { x: side * arc.across, z: layout.front - along, yaw: side * Math.PI / 2 }
  const turn = (along - center) / arc.across
  return {
    x: side * arc.across * Math.cos(turn),
    z: layout.front - center - arc.across * Math.sin(turn),
    yaw: side * (Math.PI / 2 + turn),
  }
}
// Each side starts with a desk flush to the front edge, facing across the stage. The rest
// spread evenly along the row toward the center line, up to a comfortable maximum gap.
const rehearsalFlushEdge = 0.375
const rehearsalMaxDeskGap = 3
const rehearsalDeskHalfWidth = (players: DeskPlayers['players']) => (players === 2 ? 1.4 : 0) + 0.725
const rehearsalDeskArc = (layout: ArcLayout, arc: RehearsalArc, left: RehearsalDesk[], right: RehearsalDesk[]): MusicianDesk[] =>
  ([[-1, left], [1, right]] as const).flatMap(([side, desks]) => {
    const halves = desks.map(([, players = 2]) => rehearsalDeskHalfWidth(players))
    // Distances below are measured along the row from the front edge.
    const toCenter = rehearsalArcCenter(arc) + arc.across * Math.PI / 2 - rehearsalFlushEdge
    const occupied = halves.reduce((total, half) => total + 2 * half, 0)
    const maxGap = layout.rowMaxDeskGap?.[layout.arcs.indexOf(arc)] ?? rehearsalMaxDeskGap
    // Half a gap on each side of the center line makes the center seam one regular desk gap.
    const gap = Math.min(maxGap, (toCenter - occupied) / (desks.length - 0.5))
    let along = rehearsalFlushEdge - gap
    return desks.map(([section, players = 2, tentative], index): MusicianDesk => {
      along += gap + (index > 0 ? halves[index - 1] : 0) + halves[index]
      return { ...rehearsalArcAlong(layout, arc, side, along), section, players, ...(tentative && { tentative }) }
    })
  })
const arcOrchestra = (layout: ArcLayout): Pick<VenueDefinition,
  'conductor' | 'musicianDesks' | 'musicianRows' | 'musicianGroups' | 'grandPianos' | 'harps'> => {
  const { arcs } = layout
  const ahead = (z: number) => z + layout.ahead
  return {
    conductor: layout.conductor,
    musicianDesks: [
      // Desks list from the outside in on each side of the conductor.
      ...rehearsalDeskArc(layout, arcs[0], [['First violins'], ['Cellos']], [['Second violins'], ['Violas']]),
      ...rehearsalDeskArc(layout, arcs[1],
        [['First violins'], ['Cellos'], ['Cellos']],
        [['Second violins'], ['Violas'], ['Violas']]),
      ...rehearsalDeskArc(layout, arcs[2],
        [['First violins'], ['First violins'], ['Cellos'], ['Cellos']],
        [['Second violins'], ['Second violins'], ['Second violins'], ['Violas', 2, true]]),
      ...rehearsalDeskArc(layout, arcs[3],
        [['First violins'], ['First violins'], ['First violins']],
        [['Second violins'], ['Second violins', 1]]),
      ...rehearsalDeskArc(layout, arcs[4], [['First violins']], [['Second violins']]),
    ],
    musicianRows: [
      // The basses continue row 5 after its flush first-violin desk, measured along the arc
      // from the front edge in the same way as the desks. They sit on a parallel curve just
      // outside the row, leaving room for the instruments ahead of the fourth row.
      ...layout.bassAlong.map((along): MusicianRow => {
        const { across, deep } = arcs[4]
        const { x, z } = rehearsalArcAlong(layout, { across: across + 0.75, deep: deep + 0.75 }, -1, along)
        return { section: 'Basses', xs: [x], z, faceConductor: true }
      }),
      // List principals first. The two pairs straddle the conductor's center line.
      // Winds start just behind the deepest inner strings, followed by brass.
      { section: 'Flutes', xs: [-1.5, -4.5, -7.5, -10.5, -13.5, -16.5, -19.5], z: ahead(-60.5) },
      { section: 'Oboes', xs: [1.5, 4.5, 7.5], z: ahead(-60.5) },
      { section: 'Clarinets', xs: [-1.5, -4.5, -7.5, -10.5, -13.5, -16.5], z: ahead(-65) },
      { section: 'Bassoons', xs: [1.5, 4.5, 7.5], z: ahead(-65) },
      // Brass keep the winds' 3 ft spacing in one front row, principals listed first: horns, then
      // trumpets and trombones meeting at their principals, then tuba. The other horns fill the gaps behind.
      // The brass sit half a chair stage right of the winds, so their bells point between wind players.
      { section: 'Horns', xs: [-12, -15, -18, -21], z: ahead(-69.5) },
      { section: 'Horns', xs: [-13.5, -16.5, -19.5], z: ahead(-74) },
      { section: 'Trumpets', xs: [3, 0, -3, -6, -9], z: ahead(-69.5) },
      { section: 'Trombones', xs: [6, 9, 12, 15], z: ahead(-69.5) },
      { section: 'Tuba', xs: [18], z: ahead(-69.5) },
    ],
    musicianGroups: [],
    grandPianos: [],
    // Stage left, beside the third-row second violins.
    harps: [{ x: 15.5, z: ahead(-52) }],
  }
}

// The floor is a drawing extent, not a measured room boundary.
const rehearsalFloor = { width: 52, depth: 46, height: 0.25, z: -60 }
const rehearsalFront = rehearsalFloor.z + rehearsalFloor.depth / 2
const tightStringArcs = (outerAcross: number): RehearsalArc[] =>
  [1.25, 1, 1, 1, 0].map((pullIn, index) => ({
    across: 5.5 + index * (outerAcross - 5.5) / 4,
    deep: 9.5 + index * 4.5 - pullIn,
  }))
const tightRowDeskGaps = [undefined, undefined, undefined, 2]
// The basses step 3.5 ft so they reach no deeper than the third-row cellos.
const tightBassAlong = [7.25, 10.75, 14.25, 17.75]

export const rehearsalStringArcs = tightStringArcs(21.5)
const rehearsalLayout: ArcLayout = {
  front: rehearsalFront,
  conductor: { x: 0, z: rehearsalFront - 2 },
  arcs: rehearsalStringArcs,
  rowMaxDeskGap: tightRowDeskGaps,
  bassAlong: tightBassAlong,
  ahead: 0,
}

// The floor bounds the photo-fitted stage outline.
const redmondStageBounds = {
  minX: Math.min(...redmondStageOutline.map(({ x }) => x)),
  maxX: Math.max(...redmondStageOutline.map(({ x }) => x)),
  minZ: Math.min(...redmondStageOutline.map(({ z }) => z)),
  maxZ: Math.max(...redmondStageOutline.map(({ z }) => z)),
}
const redmondFloor = {
  width: redmondStageBounds.maxX - redmondStageBounds.minX,
  depth: redmondStageBounds.maxZ - redmondStageBounds.minZ,
  height: redmondDeckHeight,
  z: (redmondStageBounds.minZ + redmondStageBounds.maxZ) / 2,
}
// Redmond uses the rehearsal room's layout with tighter rows. The strings' front line is 1 ft
// upstage of the pit-lift seam, with the conductor 2 ft behind it, so the flush outside violin desks
// stand in one line. The rows step out a little less than 4 ft, leaving 6 in between the fifth-row
// violins' chair backs and the proscenium walls.
export const redmondFront = redmondHall.seamZ - 1
export const redmondConductor = { x: 0, z: redmondFront - 2 }
// A flush desk's chair backs sit this far outside its row.
const redmondChairBack = 0.72
const redmondWallClearance = 0.5
const redmondOuterAcross = redmondHall.prosceniumHalfWidth - redmondChairBack - redmondWallClearance
export const redmondStringArcs = tightStringArcs(redmondOuterAcross)
const redmondLayout: ArcLayout = {
  front: redmondFront,
  conductor: redmondConductor,
  arcs: redmondStringArcs,
  // The fourth row's desks pack toward its outside ends, so its inner violins stop short of the flutes.
  rowMaxDeskGap: tightRowDeskGaps,
  bassAlong: tightBassAlong,
  // The tighter rows let the winds, brass and harp sit 1.75 ft closer to the strings'
  // front line than in the rehearsal room, keeping the harp 1.5 ft from the second violins.
  ahead: redmondFront - rehearsalFront + 1.75,
}

const sharedPercussion = ['bald-mountain', 'masquerade', 'tchaikovsky-6'] as const
// The Pathetique percussion, following the brass by the layout's shift. The Rehearsal Room borrows
// it while this concert is in rehearsal; give it its own setup when the season moves on.
// Non-timpani depths are realigned to the middle timpani's downstage rims when the stage is built.
const arcPercussion = (ahead: number): VenueDefinition['percussion'] => [
  ...touchingTimpaniArc(-75.9 + ahead).map((drum) => ({
    ...drum, instrument: 'Timpani' as const, yaw: Math.PI,
  })),
  // Every scene uses the same marks; changeovers swap gear in place. Stage right: the snare and the
  // Masquerade table split the space between the rear horns and timpani into three equal gaps, and
  // the mark tree takes the table's mark. Stage left: bass drum, crash cymbals and tam-tam,
  // then the xylophone or the two Masquerade cymbal stands.
  { instrument: 'Snare drum', x: -5.6, z: -74.5 + ahead, yaw: Math.PI, activeIn: ['bald-mountain', 'masquerade'] },
  { instrument: 'Mark tree', x: -9.48, z: -75.25 + ahead, yaw: Math.PI, activeIn: ['bald-mountain'],
    details: 'Substitute for wind chimes' },
  { instrument: 'Bass drum', x: 7, z: -74.75 + ahead, yaw: Math.PI, activeIn: sharedPercussion },
  { instrument: 'Crash cymbals', x: 9.25, z: -74.75 + ahead, yaw: Math.PI, activeIn: sharedPercussion },
  { instrument: 'Tam-tam', x: 11.75, z: -74.75 + ahead, yaw: Math.PI, activeIn: sharedPercussion },
  { instrument: 'Xylophone', x: 16.1, z: -75.1 + ahead, yaw: Math.PI, activeIn: ['bald-mountain'] },
  { instrument: 'Suspended cymbal', x: 14.2, z: -75.25 + ahead, activeIn: ['masquerade'] },
  { instrument: 'Ride cymbal with chain', x: 16.4, z: -75.25 + ahead, activeIn: ['masquerade'],
    details: 'Substitute for sizzle cymbal' },
  { instrument: 'Auxiliary percussion table', x: -9.48, z: -74.4 + ahead, activeIn: ['masquerade'],
    details: 'Timpanist doubles on tambourine',
    station: { name: 'Masquerade table', width: 4, depth: 1.5, contents: [
      'Triangle', 'castanets', 'low and high cowbells', 'slapstick (whip substitute)', 'tambourine',
      'ratchet', 'vibraslap', 'motor horn', '3 kazoos',
    ] } },
]

export const venues: Record<VenueId, VenueDefinition> = {
  meydenbauer: {
    id: 'meydenbauer',
    name: 'Meydenbauer',
    audience: true,
    pieceScenes: true,
    schematic: false,
    tiers: [
      { width: 48, depth: 16, height: 6, z: -72 },
      { width: 48, depth: 8, height: 5, z: -60 },
      { width: 48, depth: 8, height: 4, z: -52 },
      { width: 54, depth: 8, height: 32 / 12, z: -44 },
    ],
    planOutline: 'M-24 -80H24V-48H27V-40H-27V-48H-24Z',
    musicianRows: [],
    musicianGroups: [],
    musicianDesks: [],
    grandPianos: [],
    harps: [],
    percussion: [],
  },
  crossroads: {
    id: 'crossroads',
    name: 'Crossroads Community Center',
    audience: false,
    pieceScenes: false,
    schematic: true,
    tiers: [{ width: 48, depth: 40, height: 0.25, z: -60 }],
    planOutline: 'M-24 -80H24V-40H-24Z',
    musicianDesks: [
      { section: 'First violins', players: 2, x: -4, z: -45.5, yaw: -Math.PI / 2, reverseSeatNumbers: true },
      // Second violin 2, the stand partner, takes the inside chair nearest the audio cart.
      { section: 'Second violins', players: 2, x: -1.5, z: -49.85, reverseSeatNumbers: true },
      // 3.5 ft directly behind the shared desk's right-hand player (from the players' own perspective).
      { section: 'Second violins', players: 1, x: -3.73, z: -52.89 },
      // One viola sits centered in the space reserved for a two-player desk.
      { section: 'Violas', players: 1, x: 3.2, z: -50.1 },
      { section: 'Cellos', players: 2, x: 5, z: -45.5, yaw: Math.PI / 2 },
      { section: 'Cellos', players: 2, x: 9, z: -45.5, yaw: Math.PI / 2 },
    ],
    musicianRows: [
      // Centered behind the back cello desk with room for the bass body and bow.
      { section: 'Basses', xs: [14], z: -45.5, faceConductor: true },
      // Wind seats list the principal first. Principals flank the conductor's center line, and flute 4 extends the row outward.
      { section: 'Flutes', xs: [-1.5, -4.5, -7.5, -10.5], z: -58 },
      { section: 'Oboes', xs: [1.5, 4.5], z: -58 },
      { section: 'Clarinets', xs: [-1.5, -4.5, -7.5], z: -63 },
      { section: 'Bassoons', xs: [1.5, 4.5], z: -63 },
      { section: 'Horns', xs: [4.5, 1.5, -1.5], z: -68 },
      // Trumpets aim through the gaps between the trombones.
      {
        section: 'Trumpets',
        xs: [crossroadsBrassPosition.x + 4.5, crossroadsBrassPosition.x + 7.5],
        z: crossroadsBrassPosition.z - 4,
        rotation: crossroadsTrumpetRotation,
      },
    ],
    musicianGroups: [{
      ...crossroadsBrassPosition,
      angle: crossroadsBrassAngle,
      members: [
        { section: 'Tuba', xOffset: 0, zOffset: 0 },
        { section: 'Trombones', xOffset: 3, zOffset: 0 },
        { section: 'Trombones', xOffset: 6, zOffset: 0 },
        { section: 'Trombones', xOffset: 9, zOffset: 0 },
      ],
    }],
    grandPianos: [{ x: -18, z: -45 }],
    harps: [{ x: -12.7, z: -51.5 }],
    percussion: crossroadsPercussionSetup({ x: -15, z: -62.5 }),
  },
  rehearsal: {
    id: 'rehearsal',
    name: 'Rehearsal Room',
    audience: false,
    pieceScenes: true,
    schematic: true,
    tiers: [rehearsalFloor],
    planOutline: `M${-rehearsalFloor.width / 2} ${rehearsalFloor.z - rehearsalFloor.depth / 2}h${rehearsalFloor.width}v${rehearsalFloor.depth}h${-rehearsalFloor.width}Z`,
    percussion: arcPercussion(rehearsalLayout.ahead),
    ...arcOrchestra(rehearsalLayout),
  },
  redmond: {
    id: 'redmond',
    name: 'Redmond High School',
    audience: false,
    pieceScenes: true,
    schematic: true,
    tiers: [redmondFloor],
    planOutline: `M${redmondStageOutline.map(({ x, z }) => `${+x.toFixed(3)} ${+z.toFixed(3)}`).join('L')}Z`,
    floorOutline: redmondStageOutline,
    percussion: arcPercussion(redmondLayout.ahead),
    ...arcOrchestra(redmondLayout),
  },
}

// Committed lengthwise layout: the tuba joins the horn line behind
// bassoon 2, the horns move one chair toward the center line, and the trombones and trumpets slide
// one chair along their 15° line. Percussion moves back in line with the brass on stage right, and
// the piano takes its old place beside the outer winds, away from the first-violin spot microphone.
// Both turn to face the conductor; the harp stays put.
const compactBrassPosition = { x: 7.657, z: -67.773 }
export const crossroadsCompact: VenueDefinition = {
  ...venues.crossroads,
  musicianDesks: venues.crossroads.musicianDesks.map((desk) =>
    desk.section === 'First violins'
      ? { ...desk, x: -5.2, z: -44.4 }
      // The third second violin sits behind the gap between first violin 2 and second violin 1,
      // 3.7 ft away from the conductor, the closest spot keeping 1 ft chair clearance, so the
      // violin group stays compact around its splitter.
      : desk.section === 'Second violins' && desk.players === 1
      ? { ...desk, x: -8.54, z: -49.37 }
      : desk.section === 'Second violins'
      ? { ...desk, x: desk.x - 3 }
      : desk),
  // The room's two-tier utility cart, about 40 by 18 in from the center panorama.
  audioHub: { x: -0.5, z: -49.5, width: 1.5, depth: 3.3 },
  // The electric violin DI sits beside first violin 2, clear of the violin headphone splitter.
  directInputs: [{ name: 'Electric violin (first violin 2)', label: 'DI', x: -7.7, z: -44.9 }],
  musicianRows: [
    ...venues.crossroads.musicianRows.filter(({ section }) => section !== 'Horns' && section !== 'Trumpets'),
    { section: 'Horns', xs: [1.5, -1.5, -4.5], z: -68 },
    { section: 'Tuba', xs: [4.5], z: -68 },
    {
      section: 'Trumpets',
      xs: [compactBrassPosition.x + 1.5, compactBrassPosition.x + 4.5],
      z: compactBrassPosition.z - 4,
      rotation: { angle: crossroadsBrassAngle, pivotX: compactBrassPosition.x, pivotZ: compactBrassPosition.z },
    },
  ],
  musicianGroups: [{
    ...compactBrassPosition,
    angle: crossroadsBrassAngle,
    members: [0, 3, 6].map((xOffset) => ({ section: 'Trombones' as const, xOffset, zOffset: 0 })),
  }],
  // Shifted 1 ft upstage when flute 4 joined the outer end of the flute row; moving it outward would overflow the short wall.
  grandPianos: [pianoFacingConductor(-14.5, -64.5)],
  percussion: crossroadsPercussionSetup({ x: -11.5, z: -71.5 }),
}

export const stringDeskChairPositions = (
  { x, z, players }: Pick<MusicianDesk, 'x' | 'z'> & DeskPlayers,
  yaw: number,
) => {
  const offsets = players === 2 ? [-1.4, 1.4] : [0]
  return offsets.map((offset) => ({
    x: x + Math.cos(yaw) * offset,
    z: z - Math.sin(yaw) * offset,
  }))
}

// Non-conductor-facing rows face downstage (yaw π), turned by the row rotation.
export const musicianRowSeats = ({ xs, z, rotation }: MusicianRow) => xs.map((x) => {
  if (!rotation) return { x, z, yaw: Math.PI }
  const { angle, pivotX, pivotZ } = rotation
  const dx = x - pivotX
  const dz = z - pivotZ
  return {
    x: pivotX + dx * Math.cos(angle) - dz * Math.sin(angle),
    z: pivotZ + dx * Math.sin(angle) + dz * Math.cos(angle),
    yaw: Math.PI - angle,
  }
})

export const musicianGroupSeats = ({ x, z, angle, members }: MusicianGroup) => members.map((member) => ({
  section: member.section,
  x: x + member.xOffset * Math.cos(angle) - member.zOffset * Math.sin(angle),
  z: z + member.xOffset * Math.sin(angle) + member.zOffset * Math.cos(angle),
  yaw: Math.PI - angle,
}))

export const musicianLineup = (venue: VenueDefinition) => {
  const counts = new Map<OrchestraSection, { count: number; tentative: number }>()
  const add = (section: OrchestraSection, players: number, tentative = false) => {
    const entry = counts.get(section) ?? { count: 0, tentative: 0 }
    entry[tentative ? 'tentative' : 'count'] += players
    counts.set(section, entry)
  }
  venue.musicianDesks.forEach((desk) => add(desk.section, desk.players, desk.tentative))
  venue.musicianRows.forEach((row) => add(row.section, row.xs.length))
  venue.musicianGroups.forEach((group) => group.members.forEach(({ section }) => add(section, 1)))
  return Array.from(counts, ([section, entry]) => ({ section, ...entry }))
}

export const isVenueId = (id: string | null): id is VenueId => id !== null && Object.hasOwn(venues, id)

// Venues seated in string arcs around the conductor, with no audience.
export const usesArcSeating = (id: VenueId) => id === 'rehearsal' || id === 'redmond'

export const venueFromSearch = (search: string): VenueId => {
  const id = new URLSearchParams(search).get('venue')
  return isVenueId(id) ? id : 'meydenbauer'
}
