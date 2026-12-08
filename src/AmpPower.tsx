import { useMemo } from 'react'
import { createAmpPowerLayout } from './AmpPowerLayout'
import { feedCordFeet, type ClickTrackSection } from './ClickTrackPlan'
import { communityRoom, roomOutlets, roomOutline, type Placement, type Point2 } from './CrossroadsRoom'

// Drawn like the stage plan: rear wall at the top, park windows at the bottom, serving counter on the right.
const toSvg = ({ x, z }: Point2) => ({ x: communityRoom.width - x, y: -z })
const outletKind = (kind: string) => kind === 'duplex' ? 'duplex receptacle' : 'unidentified plate, maybe not an outlet'

export default function AmpPower({ sections, placement }: { sections: ClickTrackSection[]; placement?: Placement }) {
  const { amps, strips } = useMemo(() => createAmpPowerLayout(sections, placement), [sections, placement])
  const { kitchen, window, doors } = communityRoom
  const cordLabel = (feet: number | null) => feet ? `${feet} ft` : 'too far'

  return (
    <section className="amp-power" aria-labelledby="amp-power-heading">
      <h2 id="amp-power-heading">Amp power</h2>
      <div className="amp-power-body">
        <svg className="amp-power-map" viewBox="-7 -4 50 68" role="img" aria-labelledby="amp-power-map-title">
          <title id="amp-power-map-title">Community room power plan: wall outlets, two power strips and extension cords to the amps</title>
          <polygon className="amp-power-room" points={roomOutline.map((point) => {
            const { x, y } = toSvg(point)
            return `${x},${y}`
          }).join(' ')} />
          <path className="amp-power-counter" d={`M36 ${kitchen.start}V${kitchen.end}`} />
          <text className="amp-power-wall-label" transform={`translate(38.4 ${(kitchen.start + kitchen.end) / 2}) rotate(90)`}
            textAnchor="middle">Serving counter</text>
          <path className="amp-power-window" d={`M${communityRoom.width - window.end} ${communityRoom.length}H${communityRoom.width - window.start}`} />
          <text className="amp-power-wall-label" x="18" y="61.4" textAnchor="middle">Park windows</text>
          {doors.map((door) => (
            <g key={door.start}>
              <path className="amp-power-door" d={`M0 ${door.start}V${door.end}`} />
              <text className="amp-power-wall-label" transform={`translate(-1.6 ${(door.start + door.end) / 2}) rotate(-90)`}
                textAnchor="middle">Exit</text>
            </g>
          ))}
          <text className="amp-power-wall-label" x="18" y="-1.2" textAnchor="middle">Rear wall</text>

          {strips.map((strip) => {
            const at = toSvg(strip)
            const outlet = toSvg(strip.outlet)
            return (
              <g key={strip.id} data-power-strip={strip.id}>
                <path className="amp-power-cord" d={`M${outlet.x} ${outlet.y}L${at.x} ${at.y}`} />
                <text className="amp-power-cord-label" x={(outlet.x + at.x) / 2} y={(outlet.y + at.y) / 2 - 0.8}
                  textAnchor="middle">{feedCordFeet} ft</text>
                {strip.runs.map((run) => {
                  const end = toSvg(run)
                  // Amp cords are labeled under the amp; the optional camera cord above its pole.
                  return (
                    <g key={run.id}>
                      <path className={`amp-power-cord${run.optional ? ' amp-power-optional' : ''}`} d={`M${at.x} ${at.y}L${end.x} ${end.y}`} />
                      <text className="amp-power-cord-label" x={end.x} y={run.optional ? end.y - 1 : end.y + 2.6}
                        textAnchor="middle">{run.optional ? `DJI ${cordLabel(run.cordFeet)}` : cordLabel(run.cordFeet)}</text>
                    </g>
                  )
                })}
              </g>
            )
          })}

          {roomOutlets.map((item) => {
            const { x, y } = toSvg(item)
            return (
              <g key={item.id} className={`amp-power-outlet amp-power-${item.kind}`} data-outlet={item.id}>
                <title>{`${item.label}: ${outletKind(item.kind)}, about ${item.height} ft up`}</title>
                <rect x={x - 0.9} y={y - 0.9} width="1.8" height="1.8" rx="0.3" />
                {item.kind === 'unidentified' && <text x={x} y={y + 0.55} textAnchor="middle">?</text>}
              </g>
            )
          })}
          {strips.map((strip) => {
            const { x, y } = toSvg(strip)
            return (
              <g key={strip.id} className="amp-power-strip">
                {/* The hub strip sits on the cart under the strings amp; the floor strip is drawn where its cords meet. */}
                <rect x={x - 1.3} y={strip.id === 'hub' ? y + 1.2 : y - 0.6} width="2.6" height="1.2" rx="0.3" />
                <text x={x + 1.8} y={strip.id === 'hub' ? y + 2.2 : y + 0.4}>Strip</text>
              </g>
            )
          })}
          {amps.map((amp) => {
            const { x, y } = toSvg(amp)
            return (
              <g key={amp.id} className={`amp-power-amp wiring-${amp.id}`} data-amp-power={amp.id}>
                <circle cx={x} cy={y} r="0.9" />
                <text x={x} y={y - 1.5} textAnchor="middle">{amp.label}</text>
              </g>
            )
          })}
        </svg>
        <div>
          <p>Each strip is fed from a wall outlet through a {feedCordFeet} ft heavy-duty (14 AWG) extension cord.
            Confirm the outlets on site.</p>
          <ol>
            {strips.map((strip) => (
              <li key={strip.id}>
                <strong>{strip.label}</strong> from the {strip.outlet.label.toLowerCase()}: about {strip.feed.reachFeet} ft of
                floor run{strip.feed.fits ? '' : `, longer than the ${feedCordFeet} ft cord`}. Into the strip:{' '}
                {[...strip.direct.map((item) => item.toLowerCase()),
                  ...strip.runs.map((run) => run.cordFeet === 0 ? `the ${run.label} directly` : `a ${cordLabel(run.cordFeet)} extension cord to the ${run.label}${
                    run.optional ? ' (optional, for a USB charger at the pole base)' : ''}`)].join(', ')}.
              </li>
            ))}
          </ol>
          <p>No strip plugs into another strip, and no extension cord into another extension cord. Strict venues may
            also object to a strip on an extension cord; a strip with its own built-in 25 ft cord avoids that. The amps draw only a few watts. The real
            risks are trips and pulled plugs: tape cords flat or use a cable ramp across walkways, keep them out
            of the exit doorways, and cross audio cables at right angles instead of bundling them, which also
            avoids hum on the unbalanced TS feeds.</p>
        </div>
      </div>
    </section>
  )
}