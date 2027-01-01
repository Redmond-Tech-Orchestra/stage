import { useMemo } from 'react'
import { createStagePlan } from './Venue3D'
import { stageSceneForVenue, stageSceneLabel, type StageScene } from './StageProgram'
import { musicianLineup, usesArcSeating, type VenueDefinition } from './Venues'
import { redmondCycArc, redmondHall } from './RedmondHall'
import { createClickTrackPlan, extensionCableLabel, feedCordFeet, listenerCableLabel } from './ClickTrackPlan'
import { createAmpPowerLayout, planToRoom, roomToPlan } from './AmpPowerLayout'
import {
  brassCameraPosition, cameraLabels, communityRoom, defaultComparison, mainCameraPosition, pointBounds,
  roomExitBands, roomFacing, roomOutlets, roomOutline, tableCamera, tableCameraPosition, type Placement, type Point2,
} from './CrossroadsRoom'

const stageCameraName = 'Stage camera facing center winds'
const channelLabel = (name: string) => /^Inputs? ([\d-]+):/.exec(name)?.[1] ?? ''
const shortLabel = (name: string) => name.replace(/^Inputs? [\d-]+: /, '')

const fixtureLabel = (name: string) => {
  if (channelLabel(name)) return channelLabel(name)
  if (/^Stage-(left|right) stairs/.test(name)) return ''
  if (name.startsWith('Conductor')) return ''
  if (name.startsWith('Audio hub:')) return 'Audio hub'
  return name.replace('Yamaha 7000 concert bass drum', 'Bass drum')
    .replace('Concert harp', 'Harp')
    .replace('Banchan bowl percussion table', 'Bowls')
    .replace('Auxiliary percussion table', 'Aux table')
    .replace('Crash cymbals on stand', 'Crash')
    .replace('Suspended cymbal', 'Sus. cymbal')
    .replace('Ride cymbal with chain', 'Chain ride')
    .replace('-inch timpano', '" timp.')
}

export type StagePlanLayers = {
  musicians: boolean
  microphones: boolean
  clickWiring: boolean
  power: boolean
  cameras: boolean
}

export default function StagePlan({ scene: requestedScene, venue, layers, onLayerChange, placement = defaultComparison.placement }: {
  scene: StageScene
  venue: VenueDefinition
  layers: StagePlanLayers
  onLayerChange: (layer: keyof StagePlanLayers, visible: boolean) => void
  placement?: Placement
}) {
  const scene = stageSceneForVenue(venue.id, requestedScene)
  const sceneName = stageSceneLabel(scene)
  const plan = useMemo(() => {
    try {
      return { items: createStagePlan(scene, venue), error: null }
    } catch (error) {
      console.error('Could not build the production stage plan.', error)
      return { items: [], error: 'Could not build the production stage plan. Please reload to try again.' }
    }
  }, [scene, venue])
  // The click track only exists for the Crossroads room.
  const clickPlan = useMemo(() => venue.id === 'crossroads' ? createClickTrackPlan(venue) : null, [venue])
  const clickTrackSections = clickPlan?.clickTrackSections ?? []
  const clickTrackWireless = clickPlan?.clickTrackWireless ?? []
  const clickTrackTransmitterFeed = clickPlan?.clickTrackTransmitterFeed
  const power = useMemo(() => {
    if (!clickPlan) return null
    const { clickTrackSections } = clickPlan
    const { strips } = createAmpPowerLayout(clickTrackSections, placement)
    return {
      outlets: roomOutlets.map((outlet) => ({ ...outlet, ...roomToPlan(outlet, placement) })),
      strips: strips.map((strip) => ({
        ...strip, at: roomToPlan(strip, placement), from: roomToPlan(strip.outlet, placement),
        runs: strip.runs.map((run) => ({ ...run, to: roomToPlan(run, placement) })),
      })),
    }
  }, [clickPlan, placement])
  if (plan.error) return <div role="alert">{plan.error}</div>
  const { items } = plan
  const inputs = items.filter((item) => channelLabel(item.name))
    .sort((a, b) => Number(channelLabel(a.name).split('-')[0]) - Number(channelLabel(b.name).split('-')[0]))
  const microphones = items.filter((item) => item.kind === 'microphone' && !item.separateRecorder)
  const micInputs = microphones.reduce<{ item: typeof microphones[number], channels: string, last: number }[]>((list, item) => {
    const first = (list.at(-1)?.last ?? 0) + 1
    const last = first + (/stereo pair/i.test(item.name) ? 1 : 0)
    return [...list, { item, channels: last > first ? `${first}-${last}` : `${first}`, last }]
  }, [])
  const micInputCount = micInputs.at(-1)?.last ?? 0
  const directInputs = items.filter((item) => item.kind === 'directInput')
    .map((item, index) => ({ item, channel: micInputCount + index + 1 }))
  const totalInputCount = micInputCount + directInputs.length
  const clickTrack = venue.id === 'crossroads'
  const rehearsal = usesArcSeating(venue.id)
  const redmond = venue.id === 'redmond'
  const rehearsalFloor = rehearsal ? venue.tiers[0] : null
  // The percussion section is rostered separately from the seated orchestra.
  const lineup = rehearsal ? [
    ...musicianLineup(venue).map((entry) => ({
      ...entry, color: items.find(({ name, kind }) => name === entry.section && kind === 'chair')?.color,
    })),
    { section: 'Timpani', count: 1, tentative: 0, color: '#c9a27a' },
    { section: 'Percussion', count: 3, tentative: 0, color: '#9aa39a' },
  ] : []
  const toPlan = (point: Point2) => roomToPlan(point, placement)
  const outline = clickTrack ? roomOutline.map(toPlan) : null
  const bounds = outline ? pointBounds(outline) : rehearsalFloor ? {
    minX: -rehearsalFloor.width / 2,
    maxX: rehearsalFloor.width / 2,
    minZ: rehearsalFloor.z - rehearsalFloor.depth / 2,
    maxZ: rehearsalFloor.z + rehearsalFloor.depth / 2,
  } : null
  const viewBox = bounds
    ? `${bounds.minX - 5} ${bounds.minZ - 3} ${bounds.maxX - bounds.minX + 10} ${bounds.maxZ - bounds.minZ + 6}`
    : '-35 -83 73 48'
  const facing = roomFacing(placement)
  const labels = cameraLabels(facing)
  const tableMarker = clickTrack ? toPlan(tableCameraPosition(facing)) : null
  const brassMarker = clickTrack ? toPlan(brassCameraPosition(facing)) : null
  const stageCamera = items.find((item) => item.name === stageCameraName)
  const conductor = items.find((item) => item.name.startsWith('Conductor mannequin'))
  const mainMarker = clickTrack && conductor
    ? toPlan(mainCameraPosition(planToRoom(conductor, placement).x, facing)) : null
  const wallCenter = clickTrack ? toPlan({ x: communityRoom.width / 2, z: -communityRoom.length / 2 }) : { x: 0, z: 0 }
  const walls = clickTrack ? [
    { id: 'windows', label: 'PARK WINDOWS', color: '#277ca8',
      start: toPlan({ x: communityRoom.window.start, z: -communityRoom.length }),
      end: toPlan({ x: communityRoom.window.end, z: -communityRoom.length }) },
    { id: 'rear', label: 'REAR WALL', color: '#526559',
      start: toPlan({ x: communityRoom.rearAlcove.finEnd, z: 0 }),
      end: toPlan({ x: communityRoom.width, z: 0 }) },
  ] : []
  const cameras = [
    ...(stageCamera ? [{ id: 'stage', label: labels.stage, at: stageCamera }] : []),
    ...(mainMarker ? [{ id: 'rear', label: labels.main, at: mainMarker }] : []),
    ...(tableMarker ? [{ id: 'table', label: labels.table, at: tableMarker }] : []),
    ...(brassMarker ? [{ id: 'kitchen', label: labels.brass, at: brassMarker }] : []),
  ]
  const source = venue.audioHub ?? { x: 0, z: -44 }
  const channelCount = inputs.reduce((total, item) => {
    const channels = channelLabel(item.name).split('-').map(Number)
    return total + (channels.length === 2 ? channels[1] - channels[0] + 1 : 1)
  }, 0)
  return (
    <div className="stage-production-page">
      <div className="stage-layer-controls" role="group" aria-label="Stage plan layers">
        <span>Show on map</span>
        <label>
          <input type="checkbox" checked={layers.musicians} aria-controls="stage-plan-drawing"
            onChange={(event) => onLayerChange('musicians', event.currentTarget.checked)} />
          Musicians
        </label>
        {!rehearsal && <label>
          <input type="checkbox" checked={layers.microphones} aria-controls="stage-plan-drawing"
            onChange={(event) => onLayerChange('microphones', event.currentTarget.checked)} />
          Mics &amp; DI
        </label>}
        {clickTrack && <label>
          <input type="checkbox" checked={layers.clickWiring} aria-controls="stage-plan-drawing"
            onChange={(event) => onLayerChange('clickWiring', event.currentTarget.checked)} />
          Click wiring
        </label>}
        {power && <label>
          <input type="checkbox" checked={layers.power} aria-controls="stage-plan-drawing"
            onChange={(event) => onLayerChange('power', event.currentTarget.checked)} />
          Amp power
        </label>}
        {!rehearsal && <label>
          <input type="checkbox" checked={layers.cameras} aria-controls="stage-plan-drawing"
            onChange={(event) => onLayerChange('cameras', event.currentTarget.checked)} />
          Cameras
        </label>}
      </div>
      <div className="stage-production">
      <div className="stage-production-map">
        <svg id="stage-plan-drawing" viewBox={viewBox} role="img" aria-label={`${venue.name} stage plan`}>
          {outline ? (
            <polygon data-room-outline="crossroads" points={outline.map(({ x, z }) => `${x},${z}`).join(' ')}
              fill="#eef1eb" stroke="#526559" strokeWidth=".15">
              <title>Community room walls</title>
            </polygon>
          ) : <path d={venue.planOutline} fill="#eef1eb" stroke="#526559" strokeWidth=".15"
            strokeDasharray={redmond ? '.6 .4' : undefined}>
            {redmond && <title>Photo-estimated stage outline</title>}
          </path>}
          {redmond && <g data-hall-walls="redmond" fontSize=".8" textAnchor="middle">
            {[-1, 1].map((side) => (
              <rect key={side} x={side < 0 ? -redmondHall.houseHalfWidth : redmondHall.prosceniumHalfWidth}
                y={redmondHall.prosceniumZ} width={redmondHall.houseHalfWidth - redmondHall.prosceniumHalfWidth}
                height={redmondHall.prosceniumDepth} fill="#4a4f4c">
                <title>Proscenium wall</title>
              </rect>
            ))}
            <line x1={-redmondHall.prosceniumHalfWidth} x2={redmondHall.prosceniumHalfWidth}
              y1={redmondHall.prosceniumZ + redmondHall.prosceniumDepth / 2}
              y2={redmondHall.prosceniumZ + redmondHall.prosceniumDepth / 2}
              stroke="#4a4f4c" strokeWidth=".15" strokeDasharray=".8 .5">
              <title>Proscenium header overhead</title>
            </line>
            {[-1, 1].map((side) => (
              <g key={side}>
                <line x1={side * redmondHall.prosceniumHalfWidth} y1={redmondHall.prosceniumZ}
                  x2={side * redmondHall.cycEdge.x} y2={redmondHall.cycEdge.z} stroke="#8a9a8f" strokeWidth=".1"
                  strokeDasharray=".4 .4">
                  <title>Estimated audience sightline edge; the wing beyond is offstage floor</title>
                </line>
                <text x={side * (redmondHall.houseHalfWidth + redmondHall.cycEdge.x) / 2}
                  y={(redmondHall.prosceniumZ + redmondHall.cycEdge.z) / 2} fill="#8a9a8f"
                  transform={`rotate(${side * 90} ${side * (redmondHall.houseHalfWidth + redmondHall.cycEdge.x) / 2} ${(redmondHall.prosceniumZ + redmondHall.cycEdge.z) / 2})`}>
                  {side < 0 ? 'STAGE-RIGHT WING' : 'STAGE-LEFT WING'}
                </text>
              </g>
            ))}
            <polyline points={redmondCycArc.map(({ x, z }) => `${x},${z}`).join(' ')} fill="none"
              stroke="#6f8fb8" strokeWidth=".4">
              <title>Cyclorama</title>
            </polyline>
            <line x1={-redmondHall.seamHalfWidth} x2={redmondHall.seamHalfWidth}
              y1={redmondHall.seamZ} y2={redmondHall.seamZ} stroke="#8a9a8f" strokeWidth=".1" strokeDasharray=".4 .4">
              <title>Pit lift seam (lift raised to stage level)</title>
            </line>
            {[-1, 1].map((side) => (
              <text key={side} x={side * (redmondHall.houseHalfWidth + redmondHall.prosceniumHalfWidth) / 2}
                y={redmondHall.prosceniumZ + redmondHall.prosceniumDepth / 2 + 0.3} fill="#fff" fontSize=".7">
                {side < 0 ? 'PROSCENIUM' : `${Math.round(redmondHall.prosceniumHalfWidth * 2)} FT OPENING`}
              </text>
            ))}
            <text x="0" y={redmondHall.cycCenterZ - 0.6} fill="#6f8fb8">CYCLORAMA</text>
            <text x="0" y={redmondHall.liftFrontZ - 0.5} fill="#8a9a8f">PIT LIFT (RAISED)</text>
          </g>}
          {clickTrack && roomExitBands.map((band) => {
            const corners = [
              { x: band.x - band.width / 2, z: band.z - band.depth / 2 },
              { x: band.x + band.width / 2, z: band.z - band.depth / 2 },
              { x: band.x + band.width / 2, z: band.z + band.depth / 2 },
              { x: band.x - band.width / 2, z: band.z + band.depth / 2 },
            ].map(toPlan)
            return <polygon key={band.id} data-exit-band={band.id}
              points={corners.map(({ x, z }) => `${x},${z}`).join(' ')} fill="#e9a551" opacity=".35">
              <title>{band.id === 'window'
                ? 'Window exit study band includes an uncertainty allowance; confirm access on site'
                : 'Approximate exit study band: confirm access on site'}</title>
            </polygon>
          })}
          {walls.map(({ id, label, color, start, end }) => {
            const mid = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 }
            const distance = Math.hypot(wallCenter.x - mid.x, wallCenter.z - mid.z)
            return <g key={id} data-room-wall={id}>
              <line x1={start.x} y1={start.z} x2={end.x} y2={end.z} stroke={color} strokeWidth=".35" />
              <text x={mid.x + (wallCenter.x - mid.x) / distance}
                y={mid.z + (wallCenter.z - mid.z) / distance}
                textAnchor="middle" fontSize=".7" fontWeight="700" fill={color}>{label}</text>
            </g>
          })}
          {clickTrack && layers.clickWiring && (
            <g className="click-track-routes" data-stage-layer="click-wiring" aria-label="Proposed click-track cable runs">
              {clickTrackSections.map((section) => (
                <g key={section.id}>
                  <path d={`M${source.x} ${source.z}L${section.x} ${section.z}`} stroke={`var(--click-${section.id})`}
                    strokeWidth=".18" strokeDasharray=".6 .3">
                    <title>{`${section.label} amplifier feed, about ${section.cableEstimateFeet} ft including slack`}</title>
                  </path>
                  {section.splitters.map((splitter) => (
                    <path key={splitter.label} d={`M${section.x} ${section.z}L${splitter.x} ${splitter.z}`}
                      stroke={`var(--click-${section.id})`} strokeWidth=".16">
                      <title>{`${splitter.label} feed: channel ${splitter.channel}, about ${splitter.feedFeet} ft, ${extensionCableLabel(splitter.extensionCables)} extension${splitter.missingFeedFeet ? `; missing ${splitter.missingFeedFeet} ft` : ''}`}</title>
                    </path>
                  ))}
                  {section.players.map((player) => {
                    const origin = section.splitters.find(({ label }) => label === player.splitter) ?? section
                    return (
                      <path key={player.label} d={`M${origin.x} ${origin.z}L${player.x} ${player.z}`}
                        stroke={`var(--click-${section.id})`} strokeWidth=".08" opacity=".7">
                        <title>{`${player.label}: channel ${player.channel}${player.splitter ? ` via ${player.splitter.toLowerCase()}` : ''}, about ${player.routeFeet} ft; ${listenerCableLabel(player)}`}</title>
                      </path>
                    )
                  })}
                </g>
              ))}
            </g>
          )}
          {(venue.schematic ? [] : [-80, -64, -56, -48]).map((z) => (
            <path key={z} d={`M-24 ${z}H24`} stroke="#a6b4a9" strokeWidth=".1" />
          ))}
          {items.filter((item) => item.kind === 'fixture' && item.name !== stageCameraName
            && (item.isInfrastructure || layers.musicians)).map((item, index) => (
            <g key={index} data-stage-layer={item.isInfrastructure ? undefined : 'musicians'}>
              <title>{item.name
                + (item.percussionActive === null ? '' : ` — ${item.percussionActive ? 'active' : 'parked / inactive'} in ${sceneName}`)
                + (item.percussionDetails ? `. ${item.percussionDetails}` : '')}</title>
              {rehearsal && item.name.endsWith('-inch timpano')
                ? <circle cx={item.x} cy={item.z} r={item.width / 2 - 0.05}
                    fill="#d4ddd5" stroke="#607365" strokeWidth=".1" />
                : <rect {...(item.footprint
                    ? {
                      x: -item.footprint.width / 2, y: (item.footprint.offsetZ ?? 0) - item.footprint.depth / 2,
                      width: item.footprint.width, height: item.footprint.depth,
                      transform: `translate(${item.x} ${item.z}) rotate(${-item.yaw * 180 / Math.PI})`,
                    }
                    : {
                      x: item.centerX - item.width / 2, y: item.centerZ - item.depth / 2,
                      width: item.width, height: item.depth,
                    })} rx=".12"
                    fill={item.percussionActive === false ? '#edf0ed' : '#d4ddd5'}
                    stroke={item.percussionActive === false ? '#a2aaa4' : '#607365'}
                    strokeDasharray={item.percussionActive === false ? '.3 .2' : undefined}
                    strokeWidth=".1" />}
              {Array.from({ length: item.stairCount }, (_, step) => (
                <line key={step}
                  x1={item.centerX - item.width / 2 + step * item.width / item.stairCount}
                  x2={item.centerX - item.width / 2 + step * item.width / item.stairCount}
                  y1={item.centerZ - item.depth / 2} y2={item.centerZ + item.depth / 2}
                  stroke="#607365" strokeWidth=".1" />
              ))}
              {item.stairCount > 0 && (
                <path d="M2 .5H-2l.6 -.3m-.6 .3l.6 .3"
                  transform={`translate(${item.centerX} ${item.centerZ}) scale(${item.centerX > 0 ? 1 : -1} 1)`}
                  fill="none" stroke="#233b2b" strokeWidth=".15" />
              )}
              <text x={item.centerX}
                y={item.name.startsWith('Audio hub:') ? item.centerZ - item.depth / 2 - 0.25 : item.centerZ}
                textAnchor="middle" fontSize=".48"
                fill={item.percussionActive === false ? '#818b84' : '#233b2b'}>
                {fixtureLabel(item.name)}
              </text>
            </g>
          ))}
          {layers.cameras && cameras.map(({ id, label, at }) => (
            <g key={id} data-stage-layer="cameras" data-camera={id}>
              <title>{label}</title>
              <g transform={`translate(${at.x} ${at.z})`}>
                {id === 'table' && <rect x={-tableCamera.width / 2} y={-tableCamera.depth / 2}
                  width={tableCamera.width} height={tableCamera.depth} rx=".12"
                  transform={`rotate(${placement.yaw})`}
                  fill="#d4ddd5" stroke="#607365" strokeWidth=".1" />}
                <path d="M-.62 .38L0 -.6L.62 .38Z" fill="#eaf4f8" stroke="#286c8d" strokeWidth=".12" />
                <circle cy=".08" r=".2" fill="#286c8d" />
                <text x="0" y="1.55" textAnchor="middle" fontSize=".48" fill="#174e68">{label}</text>
              </g>
            </g>
          ))}
          {layers.musicians && items.filter((item) => item.kind === 'chair').map((item, index) => (
            <g key={index} data-stage-layer="musicians" transform={`translate(${item.x} ${item.z}) rotate(${-item.yaw * 180 / Math.PI})`}
              opacity={item.tentative ? 0.45 : undefined}>
              <title>{item.tentative ? `${item.name} (hoped for, not yet confirmed)` : item.name}</title>
              <rect x="-.725" y="-.7" width="1.45" height="1.4" rx=".15" fill={item.color} stroke="#35463b" strokeWidth=".07"
                strokeDasharray={item.tentative ? '.22 .14' : undefined} />
              <path d="M-.72 .62H.72" stroke="#233b2b" strokeWidth=".2" strokeDasharray={item.tentative ? '.22 .14' : undefined} />
              <path d="M0 -.3V-.95M-.2 -.75L0 -.95L.2 -.75" fill="none" stroke="#fff" strokeWidth=".09" />
            </g>
          ))}
          {venue.schematic && layers.musicians && items.filter((item) => item.kind === 'musicStand').map((item, index) => (
            <g key={index} data-stage-layer="musicians" transform={`translate(${item.x} ${item.z}) rotate(${-item.yaw * 180 / Math.PI})`}>
              <title>{item.name}</title>
              <path d="M-.7 0H.7" stroke="#233b2b" strokeWidth=".15" strokeDasharray={item.tentative ? '.22 .14' : undefined} />
            </g>
          ))}
          {layers.microphones && microphones.map((item, index) => (
            <g key={index} className="stage-plan-mic" data-stage-layer="microphones">
              <title>{item.name}</title>
              {item.capsules.map((capsule, capsuleIndex) => (
                <g key={capsuleIndex}>
                  <line x1={item.x} y1={item.z} x2={capsule.x} y2={capsule.z} stroke="#bf442c" strokeWidth=".12" />
                  <circle cx={capsule.x} cy={capsule.z} r=".16" fill="#bf442c" />
                </g>
              ))}
              <path d={`M${item.x - .4} ${item.z + .3}L${item.x} ${item.z - .4}L${item.x + .4} ${item.z + .3}Z`}
                fill="none" stroke="#bf442c" strokeWidth=".1" />
              <circle cx={item.x} cy={item.z} r=".68" fill="#fff6eb" stroke="#bf442c" strokeWidth=".1" />
              <text x={item.x} y={item.z + .23} textAnchor="middle" fontSize=".68" fontWeight="800" fill="#842d1d">{item.label}</text>
            </g>
          ))}
          {layers.microphones && directInputs.map(({ item }) => (
            <g key={item.name} className="stage-plan-di" data-stage-layer="microphones"
              transform={`translate(${item.x} ${item.z})`}>
              <title>{`${item.name.replace(/^DI: /, '')} direct input box`}</title>
              <rect x="-.55" y="-.4" width="1.1" height=".8" rx=".1" fill="#fff6eb" stroke="#bf442c" strokeWidth=".1" />
              <text y=".17" textAnchor="middle" fontSize=".45" fontWeight="800" fill="#842d1d">{item.label}</text>
            </g>
          ))}
          {clickTrack && layers.clickWiring && (
            <g className="click-track-equipment" data-stage-layer="click-wiring">
              <circle cx="0" cy="-44" r=".42" fill="#263c33" />
              <text x=".65" y="-43.7" fontSize=".48" fontWeight="700" fill="#263c33">{venue.audioHub ? 'Podium' : 'Podium / source'}</text>
              {clickTrackSections.map((section) => {
                const atHub = section.x === venue.audioHub?.x && section.z === venue.audioHub.z
                const width = atHub ? 1.3 : 2.1
                return (
                  <g key={section.id} transform={`translate(${section.x} ${section.z})`}>
                    <rect x={-width / 2} y={atHub ? '-.48' : '-.55'} width={width} height={atHub ? '.96' : '1.1'} rx=".15" fill={`var(--click-${section.id})`} stroke="#263c33" strokeWidth=".08" />
                    <text y=".16" textAnchor="middle" fontSize={atHub ? '.23' : '.42'} fontWeight="800" fill="#fff">{atHub ? section.label : `${section.label} amp`}</text>
                    <title>{`${section.label} amp: 8 independent headphone channels`}</title>
                    {clickTrackTransmitterFeed && section.id === clickTrackTransmitterFeed.amp && (
                      <text y=".95" textAnchor="middle" fontSize=".38" fill="#263c33">
                        Wireless TX ({clickTrackTransmitterFeed.channel})
                      </text>
                    )}
                  </g>
                )
              })}
              {clickTrackSections.flatMap((section) => section.splitters.map((splitter) => (
                <g key={splitter.label} transform={`translate(${splitter.x} ${splitter.z})`}>
                  <rect x="-.32" y="-.32" width=".64" height=".64" transform="rotate(45)" fill="#fff"
                    stroke={`var(--click-${section.id})`} strokeWidth=".12" />
                  <text y=".15" textAnchor="middle" fontSize=".4" fontWeight="800" fill="#263c33">S</text>
                  <title>{`${splitter.label}: passive 1-to-${splitter.outputs} headphone splitter on channel ${splitter.channel}`}</title>
                </g>
              )))}
              {clickTrackWireless.map((recipient) => (
                <g key={recipient.label} transform={`translate(${recipient.x} ${recipient.z})`}>
                  <circle r=".55" fill="#fff" stroke="#286c8d" strokeWidth=".16" />
                  <text y=".18" textAnchor="middle" fontSize=".48" fontWeight="800" fill="#286c8d">W</text>
                  <title>{`${recipient.label}: LEKATO wireless receiver`}</title>
                </g>
              ))}
            </g>
          )}
          {power && layers.power && (
            <g className="stage-plan-power" data-stage-layer="power" aria-label="Proposed amp power cords">
              {power.strips.map((strip) => (
                <g key={strip.id} data-power-strip={strip.id}>
                  <path d={`M${strip.from.x} ${strip.from.z}L${strip.at.x} ${strip.at.z}`}
                    stroke="#c25a17" strokeWidth=".22" strokeLinecap="round">
                    <title>{`${strip.outlet.label} to the ${strip.label.toLowerCase()}: ${feedCordFeet} ft heavy-duty extension cord, about ${strip.feed.reachFeet} ft run`}</title>
                  </path>
                  <text x={(strip.from.x + strip.at.x) / 2} y={(strip.from.z + strip.at.z) / 2 - .4}
                    textAnchor="middle" fontSize=".55" fontWeight="800" fill="#9c4511"
                    stroke="#fff" strokeWidth=".14" paintOrder="stroke">{feedCordFeet} ft</text>
                  {strip.runs.map((run) => {
                    const outward = run.to.x < strip.at.x ? -1 : 1
                    const cord = run.cordFeet === 0 ? 'direct' : run.cordFeet ? `${run.cordFeet} ft` : 'too far'
                    return (
                      <g key={run.id}>
                        <path d={`M${strip.at.x} ${strip.at.z}L${run.to.x} ${run.to.z}`}
                          stroke="#c25a17" strokeWidth=".22" strokeLinecap="round" strokeDasharray={run.optional ? '.5 .3' : undefined}>
                          <title>{`${strip.label} to the ${run.label}${run.optional ? ' (optional)' : ''}: ${run.cordFeet === 0 ? 'plugs in directly' : run.cordFeet ? `${run.cordFeet} ft extension cord` : 'no stock cord reaches'}, about ${run.reachFeet} ft run`}</title>
                        </path>
                        <text x={(strip.at.x + run.to.x) / 2 + outward * .5} y={(strip.at.z + run.to.z) / 2}
                          textAnchor={outward < 0 ? 'end' : 'start'} fontSize=".55" fontWeight="800" fill="#9c4511"
                          stroke="#fff" strokeWidth=".14" paintOrder="stroke">{cord}</text>
                      </g>
                    )
                  })}
                </g>
              ))}
              {power.outlets.map((item) => (
                <g key={item.id} data-outlet={item.id} transform={`translate(${item.x} ${item.z})`}>
                  <title>{`${item.label}: ${item.kind === 'duplex' ? 'duplex receptacle' : 'unidentified plate, maybe not an outlet'}, about ${item.height} ft up`}</title>
                  <rect x="-.45" y="-.45" width=".9" height=".9" rx=".12"
                    fill={item.kind === 'duplex' ? '#c25a17' : '#fff'} stroke={item.kind === 'duplex' ? '#fff' : '#c25a17'}
                    strokeWidth=".1" strokeDasharray={item.kind === 'duplex' ? undefined : '.2 .15'} />
                  {item.kind === 'unidentified' && <text y=".25" textAnchor="middle" fontSize=".65" fontWeight="800" fill="#9c4511">?</text>}
                </g>
              ))}
              {power.strips.map((strip) => (
                <g key={strip.id} transform={`translate(${strip.at.x} ${strip.at.z})`}>
                  <title>{`${strip.label}, surge protected: ${[...strip.direct, ...strip.runs.map(({ label }) => label)].join(', ')}`}</title>
                  <rect x="-.8" y="-.3" width="1.6" height=".6" rx=".12" fill="#fff" stroke="#c25a17" strokeWidth=".14" />
                </g>
              ))}
            </g>
          )}
          {rehearsalFloor && <g fontSize=".9" fill="#526559" textAnchor="middle">
            <text x={-rehearsalFloor.width / 3} y={rehearsalFloor.z + rehearsalFloor.depth / 2 + 2}>STAGE RIGHT</text>
            <text x={rehearsalFloor.width / 3} y={rehearsalFloor.z + rehearsalFloor.depth / 2 + 2}>STAGE LEFT</text>
          </g>}
          <text x={bounds ? (bounds.minX + bounds.maxX) / 2 : 0} y={bounds ? bounds.maxZ + 2 : -37}
            textAnchor="middle" fontSize="1" fill="#526559">{rehearsal ? 'CONDUCTOR SIDE' : 'DOWNSTAGE / AUDIENCE'}</text>
        </svg>
      </div>
      {rehearsal ? (
        <aside className="stage-input-list" aria-label="Rehearsal orchestra lineup">
          <header className="stage-input-header">
            <h2>Orchestra lineup <span>{lineup.reduce((total, { count }) => total + count, 0)}</span></h2>
            <p>Plus harp</p>
          </header>
          <ol tabIndex={0} aria-label="Players by orchestra section">
            {lineup.map(({ section, count, tentative, color }) => (
              <li key={section}>
                <strong>{count}</strong>
                <span aria-hidden="true" className="stage-lineup-swatch"
                  style={{ backgroundColor: color }} />
                <span>{section}{tentative > 0 && <em className="stage-lineup-hoped"> +{tentative} hoped</em>}</span>
              </li>
            ))}
          </ol>
          <p className="stage-input-reserved">Draft layout. Room dimensions and clearances are not yet confirmed.</p>
        </aside>
      ) : venue.schematic ? (
        <aside className="stage-input-list" aria-label="Proposed microphone and DI input list">
          <header className="stage-input-header">
            <h2>{directInputs.length ? 'Inputs' : 'Mic inputs'} <span>{totalInputCount}</span></h2>
            <p>{microphones.length} proposed microphones{directInputs.length
              ? <> <span aria-hidden="true">/</span> {directInputs.length} DI</> : null}</p>
          </header>
          <ol tabIndex={0} aria-label="Microphone and DI inputs">
            {micInputs.map(({ item, channels }) => (
              <li key={item.name}><strong>{channels}</strong><span>{item.name.replace(/^Mic: /, '')} ({item.label})</span></li>
            ))}
            {directInputs.map(({ item, channel }) => (
              <li key={item.name}><strong>{channel}</strong><span>{item.name.replace(/^DI: /, '')} ({item.label})</span></li>
            ))}
          </ol>
        </aside>
      ) : <aside className="stage-input-list" aria-label="Production input patch list">
        <header className="stage-input-header">
          <h2>Input patch <span>{channelCount}</span></h2>
          <p>{channelCount - 4} microphones <span aria-hidden="true">/</span> 4 DI channels</p>
        </header>
        <ol tabIndex={0} aria-label="Input channels">
          {inputs.map((item) => (
            <li key={item.name}><strong>{channelLabel(item.name)}</strong><span>{shortLabel(item.name)}</span></li>
          ))}
        </ol>
        {scene !== 'barber' && <p className="stage-input-reserved">Input 3 reserved for violin soloist.</p>}
      </aside>}
      </div>
    </div>
  )
}
