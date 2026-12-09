import {
  musicianGroupSeats,
  musicianLineup,
  musicianRowSeats,
  stringDeskChairPositions,
  crossroadsCompact,
  type OrchestraSection,
  type VenueDefinition,
} from './Venues.ts'

export type ClickTrackSectionId = 'strings' | 'winds' | 'brass'
export type ClickTrackListener = OrchestraSection | 'Conductor'
export type ClickTrackExtension = { lengthFeet: number; lengthLabel: string }
export type ClickTrackPlayer = {
  section: ClickTrackListener
  label: string
  x: number
  z: number
  amp: ClickTrackSectionId | null
  channel: number | null
  splitter: string | null
  straightFeet: number | null
  routeFeet: number | null
  extensionCables: ClickTrackExtension[]
  headphoneCordFeet: number | null
}
export type ClickTrackSplitter = {
  label: string
  purpose: string
  amp: ClickTrackSectionId
  channel: number
  x: number
  z: number
  outputs: number
  straightFeet: number
  feedFeet: number
  extensionCables: ClickTrackExtension[]
  missingFeedFeet: number
}
export type ClickTrackSection = {
  id: ClickTrackSectionId
  label: string
  x: number
  z: number
  directRouteFeet: number
  cableEstimateFeet: number
  players: ClickTrackPlayer[]
  splitters: ClickTrackSplitter[]
  unserved: ClickTrackPlayer[]
}

const conductorPodium = { x: 0, z: -44 }
const ampChannels = 8
export const clickTrackInventory = {
  audioInterface: 'Focusrite Scarlett 2i2 (4th generation)',
  headphoneAmps: 3,
  wirelessTransmitters: 1,
  wirelessReceivers: 6,
  headphoneExtensions: [
    { count: 2, lengthFeet: 2 / 0.3048, lengthLabel: '2 m' },
    { count: 15, lengthFeet: 6, lengthLabel: '6 ft' },
    { count: 8, lengthFeet: 10, lengthLabel: '10 ft' },
  ],
  splitters: { count: 7, outputs: 5 },
  headphones: { count: 12, cordMeters: 1.2 },
  earbuds: { count: 15, cordMeters: 1.2 },
}
// Cord estimate: drop from the ears to the floor, floor distance plus 10% for routing around chair legs, and slack.
export const cordRouteFactor = 1.1
export const cordSlackFeet = 1
export const seatedEarDropFeet = 3.75
// Standing ear height plus the 8 in podium.
export const conductorEarDropFeet = 6
const trumpetRiserFeet = 5.4 / 12
// A floor-level splitter feed has no ear drop, only routing and a little slack at the plugs.
const splitterFeedSlackFeet = 0.5

// Scarlett 2i2 feeds each amp directly. The rear line outputs are balanced mono,
// so they use TS leads with the LZSIG in mono mode; a balanced TRS lead into a
// stereo input puts opposite polarities on left and right.
export const clickTrackSourceFeeds: { output: string; amp: ClickTrackSectionId; cable: string; ampMode: 'stereo' | 'mono' }[] = [
  { output: 'Headphone out', amp: 'strings', cable: '1/4 in TRS stereo', ampMode: 'stereo' },
  { output: 'Line out 1 (L)', amp: 'winds', cable: '1/4 in TS mono', ampMode: 'mono' },
  { output: 'Line out 2 (R)', amp: 'brass', cable: '1/4 in TS mono', ampMode: 'mono' },
]
const ampPositions: Record<ClickTrackSectionId, { label: string; x: number; z: number }> = {
  strings: { label: 'Strings', x: 0, z: -48 },
  winds: { label: 'Winds', x: -4.25, z: -60.5 },
  brass: { label: 'Brass', x: 8.5, z: -69.25 },
}

const sectionAmp: Partial<Record<ClickTrackListener, ClickTrackSectionId>> = {
  Conductor: 'strings',
  'First violins': 'strings',
  'Second violins': 'strings',
  Violas: 'strings',
  Cellos: 'strings',
  Flutes: 'winds',
  Oboes: 'winds',
  Clarinets: 'winds',
  Bassoons: 'winds',
  Horns: 'brass',
  Trumpets: 'brass',
  Trombones: 'brass',
  Tuba: 'brass',
}

const wirelessPlayerLabels: string[] = []

// Each floor splitter shares one feed and channel; its position follows its listeners.
type SplitterPlan = {
  label: string
  purpose: string
  amp: ClickTrackSectionId
  outputs: number
  members: string[]
}
const splitterPlans: SplitterPlan[] = [
  // Second violin 2 sits on the inside chair closest to the cart, so it keeps a direct output with its own volume.
  { label: 'Violin splitter', purpose: 'first violins and second violins 1 and 3', amp: 'strings', outputs: 4, members: ['First violin 1', 'First violin 2', 'Second violin 1', 'Second violin 3'] },
  { label: 'Cello splitter', purpose: 'cellos', amp: 'strings', outputs: 4, members: ['Cello 1', 'Cello 2', 'Cello 3', 'Cello 4'] },
  { label: 'Flute/clarinet splitter', purpose: 'flutes 2, 3 and 4 and clarinets 2 and 3', amp: 'winds', outputs: 5, members: ['Flute 2', 'Flute 3', 'Flute 4', 'Clarinet 2', 'Clarinet 3'] },
  { label: 'Double-reed splitter', purpose: 'oboes and bassoons', amp: 'winds', outputs: 4, members: ['Oboe 1', 'Oboe 2', 'Bassoon 1', 'Bassoon 2'] },
  { label: 'Horn splitter', purpose: 'horns', amp: 'brass', outputs: 3, members: ['Horn 1', 'Horn 2', 'Horn 3'] },
  { label: 'Trumpet/trombone splitter', purpose: 'trumpets and trombones', amp: 'brass', outputs: 5, members: ['Trumpet 1', 'Trumpet 2', 'Trombone 1', 'Trombone 2', 'Trombone 3'] },
]
const playerSeats = (venue: VenueDefinition) => {
  const seats: { section: ClickTrackListener; x: number; z: number }[] = [{ section: 'Conductor', ...conductorPodium }]
  venue.musicianDesks.forEach((desk) => {
    const yaw = desk.yaw ?? Math.atan2(desk.x - conductorPodium.x, desk.z - conductorPodium.z)
    const chairs = stringDeskChairPositions(desk, yaw)
    if (desk.reverseSeatNumbers) chairs.reverse()
    chairs.forEach((seat) => seats.push({ section: desk.section, ...seat }))
  })
  venue.musicianRows.forEach((row) => musicianRowSeats(row).forEach((seat) => seats.push({ section: row.section, ...seat })))
  venue.musicianGroups.forEach((group) => musicianGroupSeats(group).forEach((seat) => seats.push(seat)))
  return seats
}

const roundTenth = (value: number) => Math.round(value * 10) / 10
const roundUpTenth = (value: number) => Math.max(0, Math.ceil((value - 1e-9) * 10) / 10)

export const extensionCableLabel = (cables: ClickTrackExtension[]) =>
  cables.length ? cables.map(({ lengthLabel }) => lengthLabel).join(' + ') : 'No extension'

export const listenerCableLabel = (player: ClickTrackPlayer) => player.section === 'Conductor'
  ? 'Own long cord (confirmed)'
  : `${extensionCableLabel(player.extensionCables)}${player.extensionCables.length ? ' extension' : ''}; `
    + `headphone cord for floor route ${player.headphoneCordFeet} ft`

const earDropFeet = (section: ClickTrackListener) => section === 'Conductor'
  ? conductorEarDropFeet
  : seatedEarDropFeet + (section === 'Trumpets' ? trumpetRiserFeet : 0)

const allocateExtensions = (players: ClickTrackPlayer[], splitters: ClickTrackSplitter[]) => {
  const available = clickTrackInventory.headphoneExtensions.flatMap(({ count, lengthFeet, lengthLabel }) =>
    Array.from({ length: count }, () => ({ lengthFeet, lengthLabel })))
    .sort((a, b) => b.lengthFeet - a.lengthFeet)

  // Shared feeds must reach without a headphone cord. Keep the longest remaining cables for listeners.
  for (const splitter of [...splitters].sort((a, b) => b.feedFeet - a.feedFeet)) {
    let remainingFeet = splitter.feedFeet
    while (remainingFeet > 1e-9 && available.length) {
      const sufficient = available.findLastIndex(({ lengthFeet }) => lengthFeet >= remainingFeet)
      const [cable] = available.splice(sufficient < 0 ? 0 : sufficient, 1)
      splitter.extensionCables.push(cable)
      remainingFeet -= cable.lengthFeet
    }
    splitter.missingFeedFeet = roundUpTenth(remainingFeet)
  }
  const listeners = players.filter((player) => player.amp !== null && player.section !== 'Conductor')
    .sort((a, b) => b.routeFeet! - a.routeFeet!)
  for (const player of listeners) {
    const cable = available.shift()
    if (cable) player.extensionCables.push(cable)
    player.headphoneCordFeet = roundUpTenth(player.routeFeet! - (cable?.lengthFeet ?? 0))
  }
}

const listenerLabel = (section: ClickTrackListener, number: number) => section === 'Conductor'
  ? 'Conductor'
  : `${section === 'Violas' ? 'Viola' : section === 'Tuba' ? 'Tuba' : section.replace(/s$/, '')} ${number}`

const buildPlan = (venue: VenueDefinition, positions: typeof ampPositions) => {
  const sectionCounts = new Map<ClickTrackListener, number>()
  const numberedSeats = playerSeats(venue).filter(({ section }) => section !== 'Basses').map((seat) => {
    const number = (sectionCounts.get(seat.section) ?? 0) + 1
    sectionCounts.set(seat.section, number)
    return { ...seat, label: listenerLabel(seat.section, number) }
  })
  const wirelessPlayers = wirelessPlayerLabels.map((label) => {
    const seat = numberedSeats.find((candidate) => candidate.label === label)
    if (!seat) throw new Error(`Missing listener for wireless receiver: ${label}.`)
    return { label, x: seat.x, z: seat.z }
  })
  const seats = numberedSeats.filter(({ label }) => !wirelessPlayerLabels.includes(label))
  const positionedSplitters = splitterPlans.map((plan) => {
    const members = seats.filter(({ label }) => plan.members.includes(label))
    if (members.length !== plan.members.length) throw new Error(`Missing listeners for ${plan.label}.`)
    return {
      ...plan,
      x: (Math.min(...members.map(({ x }) => x)) + Math.max(...members.map(({ x }) => x))) / 2,
      z: (Math.min(...members.map(({ z }) => z)) + Math.max(...members.map(({ z }) => z))) / 2,
    }
  })
  const channelCounts: Record<ClickTrackSectionId, number> = { strings: 0, winds: 0, brass: 0 }
  const splitters: ClickTrackSplitter[] = []
  const players = seats.map((seat): ClickTrackPlayer => {
    const { label } = seat
    const splitterPlan = positionedSplitters.find(({ members }) => members.includes(label))
    const amp = splitterPlan?.amp ?? sectionAmp[seat.section] ?? null
    const ampPosition = amp ? positions[amp] : null
    let splitter = splitterPlan ? splitters.find((item) => item.label === splitterPlan.label) : undefined
    if (!amp || !ampPosition || (!splitter && channelCounts[amp] >= ampChannels)) {
      return {
        ...seat, label, amp: null, channel: null, splitter: null,
        straightFeet: null, routeFeet: null, extensionCables: [], headphoneCordFeet: null,
      }
    }
    channelCounts[amp] += splitter ? 0 : 1
    if (splitterPlan && !splitter) {
      const straightFeet = Math.hypot(splitterPlan.x - ampPosition.x, splitterPlan.z - ampPosition.z)
      const feedFeet = straightFeet * cordRouteFactor + splitterFeedSlackFeet
      const { members: _members, ...plan } = splitterPlan
      splitter = {
        ...plan,
        amp,
        channel: channelCounts[amp],
        straightFeet: roundTenth(straightFeet),
        feedFeet: roundTenth(feedFeet),
        extensionCables: [],
        missingFeedFeet: 0,
      }
      splitters.push(splitter)
    }
    const origin = splitter ?? ampPosition
    const straightFeet = Math.hypot(seat.x - origin.x, seat.z - origin.z)
    const routeFeet = earDropFeet(seat.section) + straightFeet * cordRouteFactor + cordSlackFeet
    return {
      ...seat,
      label,
      amp,
      channel: splitter?.channel ?? channelCounts[amp],
      splitter: splitter?.label ?? null,
      straightFeet: roundTenth(straightFeet),
      routeFeet: roundTenth(routeFeet),
      extensionCables: [],
      headphoneCordFeet: roundTenth(routeFeet),
    }
  })
  // Group splitter members under their shared channel; Array.prototype.sort is stable.
  players.sort((a, b) => (a.channel ?? Infinity) - (b.channel ?? Infinity))
  return { players, splitters, channelCounts, wirelessPlayers }
}
const estimateCableFeet = (x: number, z: number, source = conductorPodium) => {
  const directRouteFeet = Math.hypot(x - source.x, z - source.z)
  return {
    directRouteFeet: roundTenth(directRouteFeet),
    cableEstimateFeet: Math.max(5, Math.ceil(directRouteFeet * 1.25 / 5) * 5),
  }
}

// Defaults to the committed Crossroads layout that the app shows.
export const createClickTrackPlan = (venue: VenueDefinition = crossroadsCompact) => {
  // The audio hub holds the interface and strings amp; the winds and brass amps sit on the floor at the
  // center of their own sections, so only one long line-level feed runs to each.
  const hub = venue.audioHub
  const seats = playerSeats(venue)
  const sectionCenter = (id: ClickTrackSectionId) => {
    const members = seats.filter(({ section }) => section !== 'Conductor' && sectionAmp[section] === id)
    const xs = members.map(({ x }) => x)
    const zs = members.map(({ z }) => z)
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }
  }
  const winds = sectionCenter('winds')
  const brassCenter = sectionCenter('brass')
  // The brass bounding-box center lands on the tuba chair; use the floor just in front of it, between the
  // horn/tuba row and the bassoons, which shortens the lead from the cart.
  const hornRowZ = Math.max(...seats.filter(({ section }) => section === 'Horns').map(({ z }) => z))
  const positions: typeof ampPositions = {
    strings: hub ? { ...ampPositions.strings, x: hub.x, z: hub.z } : ampPositions.strings,
    winds: { ...ampPositions.winds, ...winds },
    brass: { ...ampPositions.brass, x: brassCenter.x, z: hornRowZ + 2.5 },
  }
  const plan = buildPlan(venue, positions)
  allocateExtensions(plan.players, plan.splitters)
  const clickTrackSections: ClickTrackSection[] = (Object.keys(ampPositions) as ClickTrackSectionId[]).map((id) => ({
    id,
    ...positions[id],
    ...estimateCableFeet(positions[id].x, positions[id].z, venue.audioHub),
    players: plan.players.filter((player) => player.amp === id),
    splitters: plan.splitters.filter((splitter) => splitter.amp === id),
    unserved: plan.players.filter((player) => player.amp === null && sectionAmp[player.section] === id),
  }))

  const bassRow = venue.musicianRows.find(({ section }) => section === 'Basses')
  if (!bassRow) throw new Error('Missing double bass row for the click-track plan.')
  const crossroadsBass = musicianRowSeats(bassRow)[0]
  const percussionPlayerMark = venue.percussion.find(({ instrument }) => instrument === 'Suspended cymbal')
  const percussionPlayer = percussionPlayerMark?.yaw === undefined
    ? undefined
    : {
        label: 'Percussionist',
        x: percussionPlayerMark.x + 2.2 * Math.sin(percussionPlayerMark.yaw) + 1.7 * Math.cos(percussionPlayerMark.yaw),
        z: percussionPlayerMark.z + 2.2 * Math.cos(percussionPlayerMark.yaw) - 1.7 * Math.sin(percussionPlayerMark.yaw),
      }
  const clickTrackWireless = [
    { label: 'Bass', x: crossroadsBass.x, z: crossroadsBass.z },
    { label: 'Piano', ...venue.grandPianos[0] },
    { label: 'Harp', ...venue.harps[0] },
    ...(percussionPlayer ? [percussionPlayer] : []),
    ...plan.wirelessPlayers,
  ] as const
  // The LZSIG has no thru output, so a spare winds-amp headphone channel feeds the transmitter.
  const transmitterAmp = 'winds'
  if (plan.channelCounts[transmitterAmp] >= ampChannels) throw new Error('No spare winds amp channel for the wireless transmitter.')
  const clickTrackTransmitterFeed: { amp: ClickTrackSectionId; channel: number } = {
    amp: transmitterAmp, channel: plan.channelCounts[transmitterAmp] + 1,
  }

  const wiredPlayers = plan.players.filter((player) => player.amp !== null)
  const listenerExtensions = wiredPlayers.reduce((total, player) => total + player.extensionCables.length, 0)
  const feedExtensions = plan.splitters.reduce((total, splitter) => total + splitter.extensionCables.length, 0)
  const extensionsAvailable = clickTrackInventory.headphoneExtensions.reduce((total, { count }) => total + count, 0)
  const listenersWithoutExtension = wiredPlayers.filter((player) =>
    player.section !== 'Conductor' && player.extensionCables.length === 0)
    .sort((a, b) => b.routeFeet! - a.routeFeet!)
  const clickTrackExtensionBuckets = [...clickTrackInventory.headphoneExtensions]
    .sort((a, b) => b.lengthFeet - a.lengthFeet)
    .map((stock) => {
      const feeds = plan.splitters.flatMap((splitter) => splitter.extensionCables
        .filter(({ lengthFeet }) => lengthFeet === stock.lengthFeet).map(() => splitter.label))
      const listeners = wiredPlayers.filter((player) =>
        player.extensionCables.some(({ lengthFeet }) => lengthFeet === stock.lengthFeet))
        .sort((a, b) => b.routeFeet! - a.routeFeet!)
      return { ...stock, feeds, listeners, spare: stock.count - feeds.length - listeners.length }
    })
  const headphoneListeners = plan.players.length + clickTrackWireless.length
  const headphoneSetsAvailable = clickTrackInventory.headphones.count + clickTrackInventory.earbuds.count
  const clickTrackTotals = {
    ampChannels: ampChannels * clickTrackSections.length,
    channelsUsed: Object.values(plan.channelCounts).reduce((total, count) => total + count, 0) + 1,
    wiredListeners: wiredPlayers.length,
    unservedListeners: plan.players.length - wiredPlayers.length,
    splitters: plan.splitters.length,
    feedExtensions,
    listenerExtensions,
    extensionsAssigned: feedExtensions + listenerExtensions,
    extensionsAvailable,
    listenersWithoutExtension: listenersWithoutExtension.length,
    splittersAvailable: clickTrackInventory.splitters.count,
    splittersShort: Math.max(0, plan.splitters.length - clickTrackInventory.splitters.count),
    longestRouteFeet: Math.max(...wiredPlayers.map((player) => player.routeFeet ?? 0)),
    headphoneSetsAvailable,
    headphoneListeners,
    listedMusicians: musicianLineup(venue).reduce((total, { count }) => total + count, 0)
      + venue.grandPianos.length + venue.harps.length + Number(Boolean(percussionPlayer)),
  } as const
  return {
    clickTrackSections, clickTrackWireless, clickTrackTransmitterFeed, clickTrackTotals,
    clickTrackExtensionBuckets, listenersWithoutExtension,
  }
}

export const { clickTrackSections, clickTrackWireless, clickTrackTransmitterFeed, clickTrackTotals } = createClickTrackPlan()

// Mains power, in room feet. Each wall outlet feeds one 25 ft heavy-duty extension cord to one
// surge strip: the kitchen-side counter outlet to the audio hub on the cart (strings amp, laptop,
// electric violin speaker amp, optional DJI camera), and the outlet by the grand piano to a floor
// strip between the winds and brass amps, with short cords to each. A strip never plugs into
// another strip, and no extension cord plugs into another extension cord.
export const ampPowerCordFeet = 1 / 0.3048
export const powerCordLengths = [10, 15, 25, 50]
export const feedCordFeet = 25
const powerRouteFactor = 1.25
const powerSlackFeet = 1

type RoomPoint = { x: number; z: number }
export type PowerRun = RoomPoint & {
  id: string; label: string; straightFeet: number; reachFeet: number; cordFeet: number | null; optional?: boolean
}
export type PowerStrip<O> = RoomPoint & {
  id: 'hub' | 'floor'; label: string; outlet: O
  feed: { straightFeet: number; reachFeet: number; fits: boolean }
  direct: string[]; runs: PowerRun[]; sockets: number
}

export const createAmpPowerPlan = <O extends RoomPoint & { kind: string }>(
  amps: (RoomPoint & { id: ClickTrackSectionId; label: string })[],
  outlets: O[],
  camera?: RoomPoint,
) => {
  const cart = amps.find(({ id }) => id === 'strings')
  if (!cart) throw new Error('Missing the strings amp on the audio cart.')
  const distance = (a: RoomPoint, b: RoomPoint) => Math.hypot(a.x - b.x, a.z - b.z)
  const cordFor = (feet: number) => feet <= 0 ? 0 : powerCordLengths.find((length) => length >= feet) ?? null
  const powered = outlets.filter(({ kind }) => kind !== 'unidentified')
  if (!powered.length) throw new Error('No wall outlet for the amp power plan.')
  const nearest = (point: RoomPoint) => powered.toSorted((a, b) => distance(a, point) - distance(b, point))[0]
  const route = (from: RoomPoint, to: RoomPoint, deviceCordFeet: number) => {
    const straightFeet = distance(from, to)
    return { straightFeet: roundTenth(straightFeet), reachFeet: roundTenth(Math.max(0, straightFeet * powerRouteFactor + powerSlackFeet - deviceCordFeet)) }
  }
  const run = (id: string, label: string, to: RoomPoint, from: RoomPoint, deviceCordFeet: number, optional?: boolean): PowerRun => {
    const reach = route(from, to, deviceCordFeet)
    return { id, label, x: to.x, z: to.z, ...reach, cordFeet: cordFor(reach.reachFeet), ...(optional ? { optional } : {}) }
  }
  const feedFor = (at: RoomPoint) => {
    const outlet = nearest(at)
    const feed = route(outlet, at, 0)
    return { outlet, feed: { ...feed, fits: feed.reachFeet <= feedCordFeet } }
  }
  const strip = (id: PowerStrip<O>['id'], label: string, at: RoomPoint, direct: string[], runs: PowerRun[]): PowerStrip<O> =>
    ({ id, label, x: roundTenth(at.x), z: roundTenth(at.z), ...feedFor(at), direct, runs, sockets: direct.length + runs.length })

  const floorAmps = amps.filter(({ id }) => id !== 'strings')
  // The floor strip sits midway between the floor amps, sliding toward the amp nearest a wall
  // outlet only as far as the 25 ft feed needs.
  const [near, far] = floorAmps.toSorted((a, b) => distance(a, nearest(a)) - distance(b, nearest(b)))
  const floorAt = (() => {
    if (!near || !far) return near
    for (let step = 10; step >= 0; step--) {
      const t = step / 20
      const at = { x: near.x + (far.x - near.x) * t, z: near.z + (far.z - near.z) * t }
      if (feedFor(at).feed.fits) return at
    }
    return near
  })()
  const hubRuns = camera ? [run('camera', 'DJI camera', camera, cart, 0, true)] : []
  return [
    strip('hub', 'Audio hub strip', cart, [`${cart.label} amp`, 'Laptop charger', 'Electric violin speaker amp'], hubRuns),
    ...(floorAt ? [strip('floor', `${floorAmps.map(({ label }, index) => index ? label.toLowerCase() : label).join(' and ')} strip`, floorAt, [],
      floorAmps.map(({ id, label, ...amp }) => run(id, `${label.toLowerCase()} amp`, amp, floorAt, ampPowerCordFeet)))] : []),
  ]
}