import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import * as defaultPlan from '../src/ClickTrackPlan.ts'
import { ampPowerCordFeet, clickTrackInventory, createAmpPowerPlan, createClickTrackPlan, feedCordFeet } from '../src/ClickTrackPlan.ts'
import { defaultComparison, placementForFacing, roomOutlets } from '../src/CrossroadsRoom.ts'
import { crossroadsCompact, musicianGroupSeats, musicianRowSeats, venues } from '../src/Venues.ts'

// The original lengthwise layout, kept as a comparison baseline for the committed compact layout.
const { clickTrackSections, clickTrackTotals, clickTrackWireless } = createClickTrackPlan(venues.crossroads)

test('the default plan measures the committed layout the app shows', () => {
  assert.deepEqual(createClickTrackPlan(), createClickTrackPlan(crossroadsCompact))
  assert.deepEqual(defaultPlan.clickTrackSections, createClickTrackPlan(crossroadsCompact).clickTrackSections)
})

const channelsOf = (id: string) => clickTrackSections.find((section) => section.id === id)!
  .players.map(({ label, channel, splitter }) => [label, channel, splitter])

test('the subway map shows assigned extensions and headphone-only stops without a top allocation table', async () => {
  const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
  try {
    const { default: ClickWiring } =
      await server.ssrLoadModule('/src/ClickWiring.tsx') as typeof import('../src/ClickWiring.tsx')
    const markup = renderToStaticMarkup(createElement(ClickWiring, { venue: crossroadsCompact }))
    const start = markup.indexOf('<svg class="click-wiring-map"')
    assert.ok(start >= 0)
    const map = markup.slice(start, markup.indexOf('</svg>', start))
    assert.ok(!markup.slice(0, start).includes('<table'))
    assert.ok(!markup.includes('click-extension-allocation'))
    assert.equal([...map.matchAll(/data-wired-listener=/g)].length, 31)
    assert.equal([...map.matchAll(/class="wiring-cord-only-stop"/g)].length, 11)
    assert.equal([...map.matchAll(/data-shared-feed=/g)].length, 6)
    const stop = (label: string) => {
      const start = map.indexOf(`data-wired-listener="${label}"`)
      assert.ok(start >= 0, label)
      const next = map.indexOf('data-wired-listener=', start + 1)
      return map.slice(start, next < 0 ? map.length : next)
    }
    const clarinet = stop('Clarinet 1')
    assert.ok(clarinet.includes('data-cable-kind="cord-only"'))
    assert.ok(clarinet.includes('>NO EXT</text>'))
    assert.ok(clarinet.includes('>Headphone cord: 8 ft+</text>'))
    const flute = stop('Flute 4')
    assert.ok(flute.includes('wiring-extension-10ft'))
    assert.ok(flute.includes('>10 ft</text>'))
    assert.ok(flute.includes('>Any headphone cord</text>'))
    const conductor = stop('Conductor')
    assert.ok(conductor.includes('data-cable-kind="own-cord"'))
    assert.ok(conductor.includes('>OWN</text>'))
    assert.ok(conductor.includes('>Long cord confirmed</text>'))
    for (const bucket of ['10 ft', '2 m', '6 ft']) {
      assert.ok(map.includes(`data-cable-bucket="${bucket}"`))
    }
    assert.ok(map.includes('11 players · headphone cord only'))
    assert.ok(map.includes('Direct diagonal cords can be shorter.'))
    const checklist = markup.slice(markup.indexOf('<details class="click-wiring-checklist"'))
    assert.ok(checklist.includes('Equipment checklist (0/'))
    assert.ok(checklist.includes('>Clear all</button>'))
    const ids = [...checklist.matchAll(/data-checklist-item="([^"]+)"/g)].map((match) => match[1])
    assert.equal(new Set(ids).size, ids.length, 'checklist items have unique persistent IDs')
    for (const id of ['headphone-amps', 'splitters-5way', 'camera-equipment', 'zoom-recorder-mics',
      'patch-winds', 'patch-brass', 'usb', 'power-cord-25', 'power-cord-10-all', 'power-strips',
      'laptop-with-charger', 'wireless-equipment']) {
      assert.ok(ids.includes(id), id)
    }
    assert.ok(checklist.includes('3 x headphone amps'))
    assert.ok(checklist.includes('Recording and camera equipment'))
    assert.ok(checklist.includes('Camera equipment'))
    assert.ok(checklist.includes('1 Zoom recorder and our pair of microphones'))
    assert.ok(checklist.includes('separate from the 15 microphones the recording engineer brings'))
    assert.ok(!ids.some((id) => ['amp-strings', 'amp-winds', 'amp-brass'].includes(id)))
    assert.ok(checklist.includes('1 x wireless transmitter and 6 x receivers'))
    assert.ok(!ids.some((id) => id === 'transmitter' || /^receiver-\d+$/.test(id)))
    assert.ok(!ids.includes('cart'), 'the venue provides the audio cart')
    assert.ok(!ids.includes('violin-speaker'), 'the player brings the electric violin amp')
    assert.ok(checklist.includes('7 five-way splitters'))
    assert.ok(checklist.includes('6 used for the mapped hubs; 1 spare.'))
    assert.ok(!ids.some((id) => ['splitters-used', 'splitters-spare'].includes(id)))
    assert.ok(!ids.includes('verify-inputs'), 'amp input verification is not a packing task')
    assert.ok(!ids.includes('amp-adapters'))
    assert.ok(!ids.includes('wireless-power'))
    assert.ok(!ids.includes('outlets'))
    assert.ok(!ids.includes('wireless-receivers-tested') && !ids.includes('sound-check'))
    assert.ok(!ids.includes('laptop-charger'))
    assert.ok(checklist.includes('1 laptop and charger'))
    assert.ok(!ids.includes('extra-extensions'), 'additional headphone extensions have already been checked')
    assert.ok(checklist.includes('15 earbuds with 1.2 m cords'))
    assert.ok(!ids.includes('listening-shortage'), 'total listening-set confirmation is not an inventory task')
    assert.ok(!ids.some((id) => id.startsWith('reach-')), 'individual reach checks are not inventory tasks')
    assert.ok(!ids.some((id) => id.startsWith('connection-')), 'output connections are shown on the map, not the checklist')
    assert.ok(checklist.includes('2 x 25 ft heavy-duty 14 AWG power extensions'))
    assert.ok(checklist.includes('3 x 10 ft power extensions'))
    assert.ok(checklist.includes('DJI camera (optional)'))
    assert.ok(!ids.includes('power-cord-10-optional'))
    assert.ok(checklist.includes('2 x surge-protected 6-outlet power strips'))
    assert.ok(!ids.includes('strip-hub') && !ids.includes('strip-floor'))
    assert.ok(checklist.includes('4th generation'))
    assert.ok(checklist.includes('USB-C data cable'))
    assert.ok(!checklist.includes('generation unconfirmed'))
    for (const bucket of ['8 x 10 ft', '2 x 2 m', '15 x 6 ft']) assert.ok(checklist.includes(bucket))
    for (const section of createClickTrackPlan(crossroadsCompact).clickTrackSections) {
      assert.ok(checklist.includes(`Estimated route: ${section.cableEstimateFeet} ft`))
      const itemStart = checklist.indexOf(`data-checklist-item="patch-${section.id}"`)
      const itemEnd = checklist.indexOf('</li>', itemStart)
      const item = checklist.slice(itemStart, itemEnd)
      assert.ok(item.includes(`1 x 1/4 in cable, at least ${section.cableEstimateFeet} ft`))
      assert.ok(!/\b(?:TRS|TS)\b/.test(item))
    }

    const facingWindows = renderToStaticMarkup(createElement(ClickWiring, {
      venue: crossroadsCompact, placement: placementForFacing(defaultComparison.placement, 'windows'),
    }))
    const windowsStart = facingWindows.indexOf('<svg class="click-wiring-map"')
    assert.equal(facingWindows.slice(windowsStart, facingWindows.indexOf('</svg>', windowsStart)), map,
      'turning the whole orchestra must not change its internal cable assignments')
    assert.ok(markup.includes('counter outlet, window end: about 24.8 ft of'))
    assert.ok(markup.includes('Counter outlet, window end to Winds and brass strip: 24.8 ft planned run'))
    assert.ok(facingWindows.includes('Counter outlet, rear end to Winds and brass strip: 23 ft planned run'))
    const custom = renderToStaticMarkup(createElement(ClickWiring, {
      venue: crossroadsCompact, placement: { x: 4, z: -10, yaw: 180 },
    }))
    assert.ok(custom.includes('data-checklist-item="power-cord-25-qty-1"'))
    assert.ok(custom.includes('data-checklist-item="power-cord-10-all-qty-2"'))
    assert.ok(!custom.includes('data-checklist-item="power-cord-25"'),
      'a checked smaller quantity must not mark the default larger quantity complete')
  } finally {
    await server.close()
  }
})

test('compact layout cable endpoints and estimates follow the moved musicians', () => {
  const compact = createClickTrackPlan(crossroadsCompact)
  const players = compact.clickTrackSections.flatMap(({ players }) => players)
  const seats = crossroadsCompact.musicianRows.flatMap((row) =>
    musicianRowSeats(row).map((seat) => ({ ...seat, section: row.section })))
    .concat(crossroadsCompact.musicianGroups.flatMap(musicianGroupSeats))
  for (const section of ['Horns', 'Tuba', 'Trumpets', 'Trombones'] as const) {
    const playerPositions = players.filter((player) => player.section === section).map(({ x, z }) => [x, z])
    assert.deepEqual(
      playerPositions.sort(),
      seats.filter((seat) => seat.section === section).map(({ x, z }) => [x, z]).sort(),
    )
  }
  const oldTuba = clickTrackSections.flatMap(({ players }) => players).find(({ label }) => label === 'Tuba 1')!
  const movedTuba = players.find(({ label }) => label === 'Tuba 1')!
  assert.notEqual(movedTuba.routeFeet, oldTuba.routeFeet)
  assert.deepEqual(compact.clickTrackWireless.find(({ label }) => label === 'Piano'), {
    label: 'Piano', ...crossroadsCompact.grandPianos[0],
  })
  assert.equal(compact.clickTrackTotals.unservedListeners, 0)
  assert.equal(compact.clickTrackTotals.headphoneListeners, clickTrackTotals.headphoneListeners)
})

test('Crossroads splitter hubs give every wired listener a channel', () => {
  assert.equal(clickTrackTotals.channelsUsed, 13)
  for (const plan of [createClickTrackPlan(venues.crossroads), createClickTrackPlan()]) {
    assert.deepEqual(plan.clickTrackTransmitterFeed, { amp: 'winds', channel: 5 })
  }
  assert.equal(clickTrackTotals.wiredListeners, 31)
  assert.equal(clickTrackTotals.unservedListeners, 0)
  assert.deepEqual(clickTrackSections.map(({ id, players }) => [id, players.length]), [
    ['strings', 11], ['winds', 11], ['brass', 9],
  ])
  assert.deepEqual(clickTrackWireless.map(({ label }) => label), ['Bass', 'Piano', 'Harp', 'Percussionist'])
  assert.equal(clickTrackTotals.headphoneListeners, 35)
  assert.equal(clickTrackTotals.listedMusicians, 34)
})

test('violin principals sit downstage of their desk partners and second violin 3 occupies the solo desk', () => {
  for (const venue of [venues.crossroads, crossroadsCompact]) {
    const strings = createClickTrackPlan(venue).clickTrackSections.find(({ id }) => id === 'strings')!
    const player = (label: string) => strings.players.find((seat) => seat.label === label)!
    for (const section of ['First violin', 'Second violin']) {
      assert.ok(player(`${section} 1`).z > player(`${section} 2`).z, `${section} 1 sits downstage`)
    }
    const soloDesk = venue.musicianDesks.find(({ section, players }) => section === 'Second violins' && players === 1)!
    assert.deepEqual([player('Second violin 3').x, player('Second violin 3').z], [soloDesk.x, soloDesk.z])
  }
})

test('the conductor uses their own long cord directly and the winds amp feeds the transmitter', () => {
  for (const venue of [venues.crossroads, crossroadsCompact]) {
    const plan = createClickTrackPlan(venue)
    const strings = plan.clickTrackSections.find(({ id }) => id === 'strings')!
    const conductor = strings.players.find(({ label }) => label === 'Conductor')!
    assert.equal(conductor.splitter, null)
    assert.equal(conductor.channel, 1)
    assert.deepEqual(conductor.extensionCables, [])
    assert.ok(!plan.listenersWithoutExtension.includes(conductor), 'the confirmed long cord is excluded from the deficit')
    assert.deepEqual(strings.splitters.map(({ label }) => label), ['Violin splitter', 'Cello splitter'])
    assert.equal(new Set(strings.players.map(({ channel }) => channel)).size, 5)
    const nearest = strings.players.find(({ label }) => label === 'Second violin 2')!
    assert.equal(nearest.splitter, null, 'the stand partner nearest the cart keeps individual volume')
    const principal = strings.players.find(({ label }) => label === 'Second violin 1')!
    assert.ok(Math.hypot(nearest.x, nearest.z + 49.5) < Math.hypot(principal.x, principal.z + 49.5),
      'second violin 2 takes the inside chair nearest the cart')
    const winds = plan.clickTrackSections.find(({ id }) => id === 'winds')!
    assert.deepEqual(plan.clickTrackTransmitterFeed, { amp: 'winds', channel: 5 })
    assert.ok(winds.players.every(({ channel }) => channel !== plan.clickTrackTransmitterFeed.channel))
    assert.equal(plan.clickTrackTotals.unservedListeners, 0)
  }
})

test('Flute 4 joins the flute/clarinet splitter with an extension, leaving RX 5 and RX 6 spare', () => {
  for (const venue of [venues.crossroads, crossroadsCompact]) {
    const plan = createClickTrackPlan(venue)
    const wired = plan.clickTrackSections.flatMap(({ players, unserved }) => [...players, ...unserved])
    assert.equal(plan.clickTrackWireless.length, clickTrackInventory.wirelessReceivers - 2)
    const seat = musicianRowSeats(venue.musicianRows.find((row) => row.section === 'Flutes')!)[3]
    const flute4 = wired.find((player) => player.label === 'Flute 4')!
    assert.deepEqual([flute4.x, flute4.z], [seat.x, seat.z])
    assert.equal(flute4.amp, 'winds')
    assert.equal(flute4.splitter, 'Flute/clarinet splitter')
    assert.equal(flute4.routeFeet, 9)
    assert.equal(flute4.extensionCables.length, 1)
    assert.ok(flute4.routeFeet! <= flute4.extensionCables[0].lengthFeet + flute4.headphoneCordFeet!)
    assert.ok(!plan.clickTrackWireless.some(({ label }) => label === 'Flute 4'))
    assert.equal(new Set([...wired, ...plan.clickTrackWireless].map(({ label }) => label)).size,
      wired.length + plan.clickTrackWireless.length)
    assert.equal(plan.clickTrackTotals.headphoneListeners, 35)
  }
})

test('Flute 4 wired assignment follows their moved seat', () => {
  const moved = {
    ...crossroadsCompact,
    musicianRows: crossroadsCompact.musicianRows.map((row) =>
      row.section === 'Flutes'
        ? { ...row, xs: row.xs.map((x) => x + 2), z: row.z - 3 }
        : row),
  }
  const original = createClickTrackPlan(crossroadsCompact).clickTrackSections
    .flatMap(({ players }) => players).find(({ label }) => label === 'Flute 4')!
  const relocated = createClickTrackPlan(moved).clickTrackSections
    .flatMap(({ players }) => players).find(({ label }) => label === 'Flute 4')!
  assert.deepEqual([relocated.x, relocated.z], [original.x + 2, original.z - 3])
})

test('the audio cart holds only the strings amp; winds and brass amps sit with their sections', () => {
  const plan = createClickTrackPlan(crossroadsCompact)
  const byId = Object.fromEntries(plan.clickTrackSections.map((section) => [section.id, section]))
  assert.deepEqual([byId.strings.x, byId.strings.z], [crossroadsCompact.audioHub!.x, crossroadsCompact.audioHub!.z])
  assert.equal(byId.strings.cableEstimateFeet, 5, 'the strings amp shares the cart with the interface')
  assert.deepEqual([byId.winds.x, byId.winds.z], [-3, -60.5], 'winds amp sits between the two wind rows')
  assert.ok(byId.brass.z > -68 && byId.brass.z < -63 && byId.brass.x > -4.5 && byId.brass.x < 13,
    'brass amp sits in front of the horn/tuba row, between it and the bassoons')
  assert.deepEqual([byId.winds.cableEstimateFeet, byId.brass.cableEstimateFeet], [15, 25],
    'line-level feeds run from the cart out to the section amps')
  for (const section of [byId.winds, byId.brass]) {
    for (const splitter of section.splitters) assert.equal(splitter.missingFeedFeet, 0, splitter.label)
  }
  const strings = byId.strings
  const oldStrings = clickTrackSections.find(({ id }) => id === 'strings')!
  const cello = strings.splitters.find(({ label }) => label === 'Cello splitter')!
  const oldCello = oldStrings.splitters.find(({ label }) => label === 'Cello splitter')!
  assert.deepEqual([cello.x, cello.z], [oldCello.x, oldCello.z])
  assert.equal(cello.extensionCables.length, 1, 'one extension still feeds the cello group')
  const players = strings.players.filter(({ section }) =>
    section === 'First violins' || section === 'Second violins')
  assert.equal(players.length, 5)
  for (const player of players) {
    const original = oldStrings.players.find(({ label }) => label === player.label)!
    assert.ok(player.x < original.x)
  }
})

test('extensions feed splitters near distant players instead of running one cord per player', () => {
  assert.deepEqual(channelsOf('strings'), [
    ['Conductor', 1, null], ['First violin 1', 2, 'Violin splitter'], ['First violin 2', 2, 'Violin splitter'],
    ['Second violin 1', 2, 'Violin splitter'], ['Second violin 3', 2, 'Violin splitter'], ['Second violin 2', 3, null], ['Viola 1', 4, null],
    ['Cello 1', 5, 'Cello splitter'], ['Cello 2', 5, 'Cello splitter'], ['Cello 3', 5, 'Cello splitter'], ['Cello 4', 5, 'Cello splitter'],
  ])
  const winds = channelsOf('winds')
  assert.deepEqual(winds.filter(([label]) => String(label).startsWith('Horn')), [])
  assert.deepEqual(channelsOf('brass'), [
    ['Horn 1', 1, 'Horn splitter'], ['Horn 2', 1, 'Horn splitter'], ['Horn 3', 1, 'Horn splitter'],
    ['Trumpet 1', 2, 'Trumpet/trombone splitter'], ['Trumpet 2', 2, 'Trumpet/trombone splitter'],
    ['Trombone 1', 2, 'Trumpet/trombone splitter'], ['Trombone 2', 2, 'Trumpet/trombone splitter'],
    ['Trombone 3', 2, 'Trumpet/trombone splitter'], ['Tuba 1', 3, null],
  ])
  const splitters = clickTrackSections.flatMap((section) => section.splitters)
  for (const splitter of splitters) {
    assert.equal(splitter.extensionCables.length, 1, splitter.label)
    assert.ok(splitter.feedFeet <= splitter.extensionCables[0].lengthFeet, splitter.label)
  }
  const players = clickTrackSections.flatMap(({ players }) => players)
  for (const splitter of splitters) {
    assert.ok(players.filter((player) => player.splitter === splitter.label).length <= splitter.outputs, splitter.label)
  }
})

test('winds use two shared extension feeds and all horns share a brass-amp splitter', () => {
  for (const venue of [venues.crossroads, crossroadsCompact]) {
    const plan = createClickTrackPlan(venue)
    const winds = plan.clickTrackSections.find(({ id }) => id === 'winds')!
    assert.deepEqual(winds.splitters.map(({ label }) => label), ['Flute/clarinet splitter', 'Double-reed splitter'])
    assert.deepEqual(winds.players.filter(({ splitter }) => splitter === 'Flute/clarinet splitter')
      .map(({ label }) => label), ['Flute 2', 'Flute 3', 'Flute 4', 'Clarinet 2', 'Clarinet 3'])
    assert.deepEqual(winds.players.filter(({ splitter }) => splitter === 'Double-reed splitter')
      .map(({ label }) => label), ['Oboe 1', 'Oboe 2', 'Bassoon 1', 'Bassoon 2'])
    assert.deepEqual(winds.players.filter(({ splitter }) => splitter === null).map(({ label }) => label),
      ['Flute 1', 'Clarinet 1'])
    assert.ok(!winds.players.some(({ section }) => section === 'Horns'))
    const brass = plan.clickTrackSections.find(({ id }) => id === 'brass')!
    assert.deepEqual(brass.splitters.map(({ label }) => label), ['Horn splitter', 'Trumpet/trombone splitter'])
    assert.deepEqual(brass.players.filter(({ splitter }) => splitter === null).map(({ label }) => label), ['Tuba 1'])
  }
  const latest = createClickTrackPlan(crossroadsCompact)
  assert.deepEqual(latest.clickTrackSections.flatMap(({ splitters }) => splitters)
    .map(({ label, feedFeet, extensionCables }) => [label, feedFeet, extensionCables.length]), [
    ['Violin splitter', 8.4, 1],
    ['Cello splitter', 9.9, 1],
    ['Flute/clarinet splitter', 5.5, 1],
    ['Double-reed splitter', 7.1, 1],
    ['Horn splitter', 7.6, 1],
    ['Trumpet/trombone splitter', 8.1, 1],
  ])
  const sharedWindRuns = latest.clickTrackSections.find(({ id }) => id === 'winds')!
    .players.filter(({ splitter }) => splitter !== null).map(({ routeFeet }) => routeFeet!)
  assert.deepEqual([...new Set(sharedWindRuns)], [9, 7.5, 8])
})

test('principal winds sit on the center line, nearest their amp', () => {
  const plan = createClickTrackPlan()
  const winds = plan.clickTrackSections.find(({ id }) => id === 'winds')!
  const seat = (label: string) => winds.players.find((player) => player.label === label)!
  assert.deepEqual(['Flute 1', 'Oboe 1', 'Clarinet 1', 'Bassoon 1'].map((label) => seat(label).x), [-1.5, 1.5, -1.5, 1.5])
  assert.equal(seat('Flute 4').x, -10.5, 'the fourth flute extends the row outward')
  assert.equal(seat('Flute 1').routeFeet, seat('Clarinet 1').routeFeet)
})

test('the winds amp and splitters move with relocated wind players', () => {
  const original = createClickTrackPlan(crossroadsCompact).clickTrackSections.find(({ id }) => id === 'winds')!
  const relocated = createClickTrackPlan({
    ...crossroadsCompact,
    musicianRows: crossroadsCompact.musicianRows.map((row) =>
      ['Flutes', 'Clarinets', 'Oboes', 'Bassoons'].includes(row.section)
        ? { ...row, xs: row.xs.map((x) => x + 2), z: row.z - 3 }
        : row),
  }).clickTrackSections.find(({ id }) => id === 'winds')!
  assert.deepEqual([relocated.x, relocated.z], [original.x + 2, original.z - 3])
  assert.notEqual(relocated.directRouteFeet, original.directRouteFeet, 'the cart-to-amp feed changes')
  for (const splitter of relocated.splitters) {
    const previous = original.splitters.find(({ label }) => label === splitter.label)!
    assert.deepEqual([splitter.x, splitter.z], [previous.x + 2, previous.z - 3])
    assert.equal(splitter.feedFeet, previous.feedFeet)
  }
  for (const player of relocated.players.filter(({ splitter }) => splitter !== null)) {
    assert.equal(player.routeFeet, original.players.find(({ label }) => label === player.label)!.routeFeet)
  }
})

test('actual stock reserves complete splitter feeds and assigns remaining cables longest-first', () => {
  for (const plan of [createClickTrackPlan(venues.crossroads), createClickTrackPlan()]) {
    const players = plan.clickTrackSections.flatMap(({ players }) => players).filter(({ section }) => section !== 'Conductor')
      .sort((a, b) => b.routeFeet! - a.routeFeet!
        || (b.extensionCables[0]?.lengthFeet ?? 0) - (a.extensionCables[0]?.lengthFeet ?? 0))
    const splitters = plan.clickTrackSections.flatMap(({ splitters }) => splitters)
    const assigned = [...splitters, ...players].flatMap(({ extensionCables }) => extensionCables)
    for (const stock of clickTrackInventory.headphoneExtensions) {
      assert.equal(assigned.filter(({ lengthFeet }) => lengthFeet === stock.lengthFeet).length, stock.count,
        `${stock.lengthLabel} stock is neither duplicated nor lost`)
    }
    for (const splitter of splitters) {
      assert.equal(splitter.missingFeedFeet, 0, splitter.label)
      assert.ok(splitter.feedFeet <= splitter.extensionCables.reduce((sum, cable) => sum + cable.lengthFeet, 0))
      assert.equal(splitter.extensionCables.length, 1)
      const shortestSufficient = [...clickTrackInventory.headphoneExtensions]
        .sort((a, b) => a.lengthFeet - b.lengthFeet).find(({ lengthFeet }) => lengthFeet >= splitter.feedFeet)!
      assert.equal(splitter.extensionCables[0].lengthFeet, shortestSufficient.lengthFeet)
    }
    for (let index = 0; index < players.length; index++) {
      const player = players[index]
      assert.ok(player.extensionCables.length <= 1, 'at most one remaining cable per musician')
      if (index > 0) {
        const previous = players[index - 1].extensionCables[0]?.lengthFeet ?? 0
        assert.ok(previous >= (player.extensionCables[0]?.lengthFeet ?? 0), 'longest cables go to longest runs')
      }
      const extensionFeet = player.extensionCables[0]?.lengthFeet ?? 0
      assert.ok(extensionFeet + player.headphoneCordFeet! >= player.routeFeet!, player.label)
      if (player.headphoneCordFeet! > 0) {
        assert.ok(extensionFeet + player.headphoneCordFeet! - 0.1 < player.routeFeet!,
          'minimum cord requirement is rounded up to the next tenth, not down')
      }
    }
    assert.equal(plan.clickTrackTotals.feedExtensions, 6)
    assert.equal(plan.clickTrackTotals.listenerExtensions, 19)
    assert.equal(plan.clickTrackTotals.extensionsAssigned, 25)
    assert.equal(plan.listenersWithoutExtension.length, 11)
  }
})

test('the compact deficit lists full headphone-cord requirements instead of assuming 10 ft cords', () => {
  const plan = createClickTrackPlan()
  assert.deepEqual(plan.clickTrackExtensionBuckets.map(({ lengthLabel, feeds, listeners, spare }) =>
    [lengthLabel, feeds.length, listeners.length, spare]), [
    ['10 ft', 5, 3, 0], ['2 m', 0, 2, 0], ['6 ft', 1, 14, 0],
  ])
  assert.deepEqual(plan.listenersWithoutExtension.map(({ label, headphoneCordFeet }) => [label, headphoneCordFeet]), [
    ['Clarinet 1', 8],
    ['Flute 3', 7.5], ['Clarinet 3', 7.5], ['Tuba 1', 7.5],
    ['Cello 1', 7.4], ['Cello 2', 7.4], ['Cello 3', 7.4], ['Cello 4', 7.4],
    ['Trombone 2', 6.7], ['First violin 2', 6.6], ['Horn 2', 4.8],
  ])
  for (const player of plan.listenersWithoutExtension) {
    assert.deepEqual(player.extensionCables, [])
    assert.equal(player.headphoneCordFeet, player.routeFeet)
  }
})

test('unreachable splitter feeds report the missing length rather than borrowing headphone reach', () => {
  const plan = createClickTrackPlan({
    ...crossroadsCompact,
    musicianDesks: crossroadsCompact.musicianDesks.map((desk) => ({ ...desk, x: desk.x + 1000 })),
  })
  const splitters = plan.clickTrackSections.flatMap(({ splitters }) => splitters)
  assert.ok(splitters.some(({ extensionCables }) => extensionCables.length > 1), 'long feeds chain available cables')
  for (const splitter of splitters) {
    const assignedFeet = splitter.extensionCables.reduce((sum, { lengthFeet }) => sum + lengthFeet, 0)
    assert.ok(assignedFeet + splitter.missingFeedFeet >= splitter.feedFeet)
    assert.ok(splitter.missingFeedFeet > 0, 'unfilled feeds are explicit')
  }
  assert.equal(plan.clickTrackTotals.extensionsAssigned, 25)
  assert.equal(plan.clickTrackTotals.listenerExtensions, 0)
  assert.equal(plan.listenersWithoutExtension.length, 30)
  assert.ok(plan.clickTrackExtensionBuckets.every(({ spare }) => spare === 0))
})

test('confirmed listening stock needs extra reach on the modeled player runs', () => {
  assert.equal(clickTrackTotals.headphoneSetsAvailable, 27)
  assert.equal(clickTrackTotals.extensionsAvailable, 25)
  assert.equal(clickTrackTotals.splittersShort, 0)
  const players = clickTrackSections.flatMap(({ players }) => players)
  for (const { cordMeters } of [clickTrackInventory.headphones, clickTrackInventory.earbuds]) {
    assert.ok(players.every(({ routeFeet }) => routeFeet! > cordMeters / 0.3048),
      'neither supplied listening set can cover these runs without extra reach')
  }
  for (const splitter of clickTrackSections.flatMap(({ splitters }) => splitters)) {
    assert.ok(players.filter(({ splitter: label }) => label === splitter.label).length <= clickTrackInventory.splitters.outputs,
      'each proposed group fits the owned 5-way splitter capacity')
  }
})

test('amp power feeds the audio hub from the counter and a winds/brass strip from the piano outlet', () => {
  const amps = [
    { id: 'strings' as const, label: 'Strings', x: 17.1, z: -28.8 },
    { id: 'winds' as const, label: 'Winds', x: 19.6, z: -17.8 },
    { id: 'brass' as const, label: 'Brass', x: 12.1, z: -12.8 },
  ]
  const [hub, floor] = createAmpPowerPlan(amps, roomOutlets, { x: 16.6, z: -24.3 })
  assert.equal(hub.outlet.id, 'counter-rear')
  assert.deepEqual(hub.direct, ['Strings amp', 'Laptop charger', 'Electric violin speaker amp'])
  assert.deepEqual(hub.runs.map(({ id, optional }) => [id, optional]), [['camera', true]])
  assert.equal(floor.outlet.id, 'exit-rail')
  for (const strip of [hub, floor]) assert.ok(strip.feed.fits && strip.feed.reachFeet <= feedCordFeet)
  // The floor strip sits on the winds-brass line, past the winds amp but no farther than the feed reaches.
  const along = (floor.x - 19.6) / (12.1 - 19.6)
  assert.ok(along > 0.2 && along <= 0.5 && Math.abs(floor.z - (-17.8 + (-12.8 + 17.8) * along)) < 0.2)
  assert.deepEqual(floor.runs.map(({ id, cordFeet }) => [id, cordFeet]), [['winds', 10], ['brass', 10]])
  for (const run of floor.runs) assert.ok(run.cordFeet! >= run.reachFeet && run.cordFeet! + ampPowerCordFeet > run.straightFeet)
  // Unidentified plates are never used, even when closer.
  const nearPlate = createAmpPowerPlan(amps, [...roomOutlets, { id: 'plate', label: 'Plate', x: 17, z: -27, height: 1, kind: 'unidentified' as const }])
  assert.equal(nearPlate[0].outlet.id, 'counter-rear')
})