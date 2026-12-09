import { useMemo } from 'react'
import AmpPower from './AmpPower'
import EquipmentChecklist from './EquipmentChecklist'
import {
  clickTrackInventory,
  clickTrackSourceFeeds,
  createClickTrackPlan,
  extensionCableLabel,
  listenerCableLabel,
  type ClickTrackExtension,
  type ClickTrackSection,
} from './ClickTrackPlan'
import type { VenueDefinition } from './Venues'
import type { Placement } from './CrossroadsRoom'

const columnWidth = 364
const ampBoxY = 248
const ampBoxHeight = 71
const ampBoxBottom = ampBoxY + ampBoxHeight
const firstChannelY = ampBoxBottom + 12

const layoutChannels = (section: ClickTrackSection) => {
  let nextY = firstChannelY
  return [...new Set(section.players.map(({ channel }) => channel))].map((channel) => {
    const players = section.players.filter((player) => player.channel === channel)
    const splitter = section.splitters.find((item) => item.channel === channel)
    const top = nextY
    const listeners = players.map((player, index) => ({
      player,
      y: top + (splitter ? 44 + index * 48 : 26),
    }))
    const lastY = listeners[listeners.length - 1].y
    nextY = lastY + 30
    return { channel, splitter, listeners, top, y: (listeners[0].y + lastY) / 2, bottom: nextY }
  })
}

const receiverLabel = (listener: string | undefined) => listener ?? 'unassigned'

function CableBadge({ cables, x, y, width = 52, ownCord = false }: {
  cables: ClickTrackExtension[]
  x: number
  y: number
  width?: number
  ownCord?: boolean
}) {
  const kind = ownCord ? 'own-cord' : cables.length ? 'extension' : 'cord-only'
  const bucket = cables.length === 1 ? cables[0].lengthLabel.replaceAll(' ', '') : 'mixed'
  const label = ownCord ? 'OWN' : cables.length > 1 ? `${cables.length} ext.`
    : cables.length ? cables[0].lengthLabel : 'NO EXT'
  return (
    <g className={`wiring-cable-badge wiring-${kind} wiring-extension-${bucket}`} data-cable-kind={kind}>
      <title>{ownCord ? 'Conductor: confirmed long headphone cord'
        : cables.length ? `${extensionCableLabel(cables)} extension` : 'No extension: use the headphone cord for the whole run'}</title>
      <rect x={x} y={y - 11} width={width} height="22" rx="5" />
      <text x={x + width / 2} y={y + 4} textAnchor="middle">{label}</text>
    </g>
  )
}

export default function ClickWiring({ venue, placement }: { venue: VenueDefinition; placement?: Placement }) {
  const plan = useMemo(() => createClickTrackPlan(venue), [venue])
  const {
    clickTrackSections, clickTrackWireless, clickTrackTransmitterFeed, clickTrackTotals,
    clickTrackExtensionBuckets, listenersWithoutExtension,
  } = plan
  const transmitterAmpIndex = clickTrackSections.findIndex(({ id }) => id === clickTrackTransmitterFeed.amp)
  // The wireless column sits beside the amp that feeds the transmitter, so that cable never crosses another line.
  const columnOf = (index: number) => index + (index > transmitterAmpIndex ? 1 : 0)
  const wirelessX = 24 + (transmitterAmpIndex + 1) * columnWidth
  const lines = clickTrackSections.map((section, index) => {
    const channels = layoutChannels(section)
    const feed = clickTrackSourceFeeds.find(({ amp }) => amp === section.id)!
    const transmitterY = section.id === clickTrackTransmitterFeed.amp
      ? (channels[channels.length - 1]?.bottom ?? firstChannelY) + 26
      : null
    return { section, channels, feed, transmitterY, x: 24 + columnOf(index) * columnWidth }
  })
  const transmitterLine = lines[transmitterAmpIndex]
  const receivers = Array.from({ length: clickTrackInventory.wirelessReceivers }, (_, index) => ({
    number: index + 1,
    listener: clickTrackWireless[index]?.label,
  }))
  const receiverY = (index: number) => firstChannelY + 26 + index * 80
  const cableKeyY = receiverY(receivers.length - 1) + 60
  const cableKeyFooter = 62 + clickTrackExtensionBuckets.length * 44
  const diagramHeight = Math.max(
    cableKeyY + cableKeyFooter + 100,
    ...lines.flatMap(({ channels, transmitterY }) => [transmitterY ?? 0, ...channels.map(({ bottom }) => bottom)]),
  ) + 36
  const sourcePorts = clickTrackSourceFeeds.map((feed, index) => ({ ...feed, x: 340 + index * 120 }))
  // Each output drops, turns once, and lands on its amp; turn heights are ordered so the routes do not cross.
  const sourceTurnY = (index: number) => [156, 212, 184][index] ?? 156 + index * 28
  const incompleteFeeds = clickTrackSections.flatMap(({ splitters }) => splitters)
    .filter(({ missingFeedFeet }) => missingFeedFeet > 0)

  return (
    <article className="click-wiring-page">
      {clickTrackTotals.unservedListeners > 0 && (
        <p role="alert">No output assigned: {clickTrackSections.flatMap(({ unserved }) =>
          unserved.map(({ label }) => label)).join(', ')}.</p>
      )}
      {incompleteFeeds.length > 0 && (
        <p role="alert">Not enough cable for splitter feeds: {incompleteFeeds.map((splitter) =>
          `${splitter.label} needs another ${splitter.missingFeedFeet} ft`).join('; ')}.
          Listeners on those splitters are not connected until the missing feed cable is supplied.</p>
      )}

      <ul className="click-wiring-legend" aria-label="Map legend">
        <li><span className="wiring-key-channel">1</span> Amp output channel</li>
        <li><span className="wiring-key-splitter" /> Passive splitter</li>
        <li><span className="wiring-key-listener" /> Musician / conductor</li>
        <li><span className="wiring-key-radio" /> Wireless, not a cable</li>
      </ul>

      <figure className="click-wiring-figure">
        <div className="click-wiring-scroll" role="region" aria-label="Scrollable click wiring diagram" tabIndex={0}>
          <svg className="click-wiring-map" viewBox={`0 0 1460 ${diagramHeight}`}
            role="img" aria-labelledby="click-wiring-title" aria-describedby="click-wiring-description">
            <title id="click-wiring-title">Crossroads click-track connections from laptop to every listener</title>
            <desc id="click-wiring-description">Cable badges show the assigned extension length.
              Dashed amber NO EXT routes use only the headphone cord. Each player shows the headphone-cord
              length still needed for the planned floor route. OWN marks the conductor's confirmed long cord.</desc>
            <g className="wiring-source">
              <rect className="wiring-device" x="24" y="32" width="172" height="96" rx="10" />
              <text className="wiring-device-title" x="40" y="65">Laptop</text>
              <text x="40" y="89">Click playback</text>
              <text className="wiring-small" x="40" y="110">Same click on L + R</text>
              <path className="wiring-cable" d="M196 80H280" />
              <text className="wiring-small" x="238" y="68" textAnchor="middle">USB data</text>

              <rect className="wiring-device wiring-focusrite" x="280" y="32" width="360" height="96" rx="10" />
              <text className="wiring-device-title" x="296" y="62">Focusrite Scarlett 2i2</text>
              <text className="wiring-small" x="296" y="84">All three outputs carry playback 1/2</text>
              {sourcePorts.map(({ output, x }) => (
                <g key={output}>
                  <circle className="wiring-port" cx={x} cy="128" r="6" />
                  <text className="wiring-small" x={x} y="114" textAnchor="middle">{output.replace(/ \(.\)$/, '')}</text>
                </g>
              ))}
            </g>

            {lines.map(({ section, channels, feed, transmitterY, x }) => {
              const center = x + 156
              const portIndex = sourcePorts.findIndex(({ amp }) => amp === section.id)
              const turnY = sourceTurnY(portIndex)
              const lastY = transmitterY ?? channels[channels.length - 1]?.y
              return (
                <g className={`wiring-line wiring-${section.id}`} key={section.id} data-amp={section.id}
                  data-source={feed.output}>
                  <path className="wiring-cable" d={`M${sourcePorts[portIndex].x} 134V${turnY}H${center}V${ampBoxY}`} />
                  <text className="wiring-feed-label" x={center} y="236" textAnchor="middle">
                    {feed.cable} · ~{section.cableEstimateFeet} ft estimate
                  </text>
                  <rect className="wiring-device" x={x} y={ampBoxY} width="324" height={ampBoxHeight} rx="10" />
                  <circle className="wiring-port" cx={center} cy={ampBoxY} r="6" />
                  <text className="wiring-device-title" x={x + 16} y="278">{section.label} amp</text>
                  <text className="wiring-small" x={x + 16} y="304">
                    From {feed.output} · {channels.length + (transmitterY === null ? 0 : 1)} of 8 outputs used
                  </text>
                  {lastY !== undefined && <path className="wiring-cable" d={`M${x + 24} ${ampBoxBottom}V${lastY}`} />}
                  {channels.map(({ channel, splitter, listeners, top, y }) => (
                    <g key={channel} data-channel={channel} data-splitter={splitter?.label}>
                      {splitter ? (
                        <>
                          <text className="wiring-hub-label" x={x + 88} y={top + 14}>
                            {splitter.label.replace(' splitter', '')} · {splitter.outputs === 2
                              ? '2-way needed'
                              : `${listeners.length} listeners`}
                          </text>
                          <path className="wiring-cable"
                            d={`M${x + 24} ${y}H${x + 106}M${x + 106} ${listeners[0].y}V${listeners[listeners.length - 1].y}`} />
                          <path className={`wiring-hub${splitter.outputs === 2 ? ' wiring-hub-needed' : ''}`}
                            d={`M${x + 92} ${y - 8}l8 8-8 8-8-8Z`}>
                            <title>{`${splitter.label}: amp output ${channel}, ${splitter.feedFeet} ft shared feed, `
                              + `${extensionCableLabel(splitter.extensionCables)} extension`
                              + `${splitter.missingFeedFeet ? `; missing ${splitter.missingFeedFeet} ft` : ''}, then ${listeners.length} listeners`}</title>
                          </path>
                          <g data-shared-feed={splitter.label}>
                            <CableBadge cables={splitter.extensionCables} x={x + 38} y={y} width={42} />
                          </g>
                        </>
                      ) : null}
                      <circle className="wiring-channel" cx={x + 24} cy={y} r="11" />
                      <text className="wiring-channel-number" x={x + 24} y={y + 4} textAnchor="middle">{channel}</text>
                      {listeners.map(({ player, y: listenerY }) => (
                        <g key={player.label} data-wired-listener={player.label}
                          className={player.section !== 'Conductor' && !player.extensionCables.length ? 'wiring-cord-only-stop' : undefined}>
                          <title>{`${player.label}: ${section.label} amp output ${channel}`
                            + (splitter ? `, ${splitter.feedFeet} ft shared feed to ${splitter.label}` : '')
                            + `, ${player.straightFeet} ft across floor, ${player.routeFeet} ft planned floor route, ${listenerCableLabel(player)}.`}</title>
                          <path className="wiring-cable wiring-listener-branch"
                            d={`M${x + (splitter ? 106 : 36)} ${listenerY}H${x + 174}`} />
                          <CableBadge cables={player.extensionCables} x={x + 114} y={listenerY}
                            ownCord={player.section === 'Conductor'} />
                          <circle className="wiring-listener" cx={x + 174} cy={listenerY} r="4" />
                          <text className="wiring-listener-label" x={x + 188} y={listenerY + 4}>{player.label}</text>
                          <text className="wiring-small wiring-cord-requirement" x={x + 188} y={listenerY + 22}>
                            {player.section === 'Conductor' ? 'Long cord confirmed'
                              : player.headphoneCordFeet ? `Headphone cord: ${player.headphoneCordFeet} ft+`
                                : 'Any headphone cord'}
                          </text>
                        </g>
                      ))}
                    </g>
                  ))}
                  {transmitterY !== null && (
                    <g data-transmitter-feed={`${section.id}-${clickTrackTransmitterFeed.channel}`}>
                      <title>{`${section.label} amp output ${clickTrackTransmitterFeed.channel} to the wireless transmitter input`}</title>
                      <path className="wiring-cable" d={`M${x + 36} ${transmitterY}H${wirelessX - 22}V${ampBoxY + ampBoxHeight / 2}H${wirelessX}`} />
                      <circle className="wiring-channel" cx={x + 24} cy={transmitterY} r="11" />
                      <text className="wiring-channel-number" x={x + 24} y={transmitterY + 4} textAnchor="middle">
                        {clickTrackTransmitterFeed.channel}
                      </text>
                      <text className="wiring-listener-label" x={x + 48} y={transmitterY - 10}>To wireless transmitter</text>
                      <text className="wiring-small" x={x + 48} y={transmitterY + 22}>1/8 in (3.5 mm) TRS stereo cable</text>
                    </g>
                  )}
                </g>
              )
            })}

            <g className="wiring-line wiring-wireless">
              <rect className="wiring-device" x={wirelessX} y={ampBoxY} width="324" height={ampBoxHeight} rx="10" />
              <circle className="wiring-port" cx={wirelessX} cy={ampBoxY + ampBoxHeight / 2} r="6" />
              <text className="wiring-device-title" x={wirelessX + 16} y="278">Wireless transmitter</text>
              <text className="wiring-small" x={wirelessX + 16} y="304">
                From {transmitterLine.section.label} amp output {clickTrackTransmitterFeed.channel} · 3.5 mm in
              </text>
              <path className="wiring-radio" d={`M${wirelessX + 24} ${ampBoxBottom}V${receiverY(receivers.length - 1)}`} />
              {receivers.map(({ number, listener }, index) => {
                const y = receiverY(index)
                return (
                  <g key={number} data-receiver={number} data-wireless-listener={listener}>
                    <title>{`Receiver ${number}: ${receiverLabel(listener)}`}</title>
                    <path className="wiring-radio" d={`M${wirelessX + 24} ${y}H${wirelessX + 50}`} />
                    <rect className={`wiring-device${listener ? '' : ' wiring-unassigned'}`}
                      x={wirelessX + 50} y={y - 16} width="74" height="32" rx="6" />
                    <text x={wirelessX + 87} y={y + 5} textAnchor="middle">RX {number}</text>
                    {listener && (
                      <>
                        <path className="wiring-cable" d={`M${wirelessX + 124} ${y}H${wirelessX + 146}`} />
                        <circle className="wiring-listener" cx={wirelessX + 146} cy={y} r="4" />
                      </>
                    )}
                    <text className="wiring-listener-label" x={wirelessX + 160} y={y + 4}>{receiverLabel(listener)}</text>
                  </g>
                )
              })}
            </g>
            <g className="wiring-cable-key" transform={`translate(${wirelessX} ${cableKeyY})`}>
              <rect className="wiring-device" width="324" height={cableKeyFooter + 100} rx="10" />
              <text className="wiring-device-title" x="16" y="28">Extension key</text>
              <text className="wiring-small" x="16" y="48">
                {clickTrackTotals.extensionsAssigned} of {clickTrackTotals.extensionsAvailable} cables assigned
              </text>
              {clickTrackExtensionBuckets.map((bucket, index) => {
                const y = 76 + index * 44
                return (
                  <g key={bucket.lengthLabel} data-cable-bucket={bucket.lengthLabel}>
                    <CableBadge cables={[bucket]} x={16} y={y} />
                    <text className="wiring-key-count" x="82" y={y - 2}>
                      {bucket.count - bucket.spare} used · {bucket.spare} spare
                    </text>
                    <text className="wiring-small" x="82" y={y + 14}>
                      {bucket.feeds.length} feeds · {bucket.listeners.length} players
                    </text>
                  </g>
                )
              })}
              <CableBadge cables={[]} x={16} y={cableKeyFooter + 16} />
              <text className="wiring-key-count" x="82" y={cableKeyFooter + 20}>
                {listenersWithoutExtension.length} players · headphone cord only
              </text>
              <text className="wiring-small" x="16" y={cableKeyFooter + 52}>Cord lengths assume floor routing.</text>
              <text className="wiring-small" x="16" y={cableKeyFooter + 68}>Direct diagonal cords can be shorter.</text>
              <text className="wiring-small" x="16" y={cableKeyFooter + 84}>OWN = conductor's confirmed long cord.</text>
            </g>
          </svg>
        </div>
      </figure>

      <div className="click-wiring-notes">
        <section>
          <h2>Plugs and cables</h2>
          <p>Laptop to 4th-generation 2i2: USB-C data cable. Check the laptop port and bring a compatible
            adapter or USB-A data cable if needed.
            Send the click to both playback channels: line out 1 carries only left, line out 2 only right.</p>
          <ul>
            {lines.map(({ section, feed }) => (
              <li key={section.id}>{feed.output} → {section.label} amp: {feed.cable} cable, ~{section.cableEstimateFeet} ft.</li>
            ))}
            <li>{transmitterLine.section.label} amp output {clickTrackTransmitterFeed.channel} (1/8 in jack) → transmitter:
              short 1/8 in (3.5 mm) TRS stereo cable. Start that output's volume low.</li>
          </ul>
          <p>Use TS (mono) cables from the rear line outputs and press MONO on those amps. These outputs are
            balanced, so a TRS lead would put opposite polarity in each ear, and may cancel in mono mode.
            The 2i2 Monitor knob sets both line outs; its headphone knob sets the {lines.find(({ feed }) => feed.output === 'Headphone out')?.section.label} feed.</p>
        </section>
        <section>
          <h2>Floor hubs and listening sets</h2>
          <p>Five-listener hubs serve Flute/clarinet and trumpets/trombones; four-listener hubs serve
            Violin, Cello and Double-reed; a three-listener hub serves the horns. That uses 6 of
            the 7 owned five-way splitters, leaving 1 spare.
            The conductor, second violin 2 and viola plug directly into the strings amp, and the tuba
            into the brass amp, so second violin 2, on the inside chair nearest the cart, keeps individual volume.
            The conductor's own long cord already reaches. Keep the wireless transmitter beside
            the winds amp. Flute 4 joins the flute/clarinet splitter.
            The five players share one channel and volume setting.
            Unused splitter sockets are not shown.</p>
          <p>RX 5 and RX 6 are spares. Check reception and receiver batteries before use.</p>
          <p>Runs are recalculated from the selected layout, with floor hubs centered between their listeners.
            Shared feeds are measured from the amp; listener runs start at the hub (or amp for direct listeners).</p>
          <p>Extensions are allocated from the actual mixed-length stock, not an assumed headphone length.
            Splitter feeds get the shortest sufficient cables first; remaining extensions go longest-first
            to the longest listener runs.
            A player with no extension needs a headphone cord covering their full listener run.
            The supplied headphones and earbuds both have 1.2 m cords. Check reach for each run,
            including with any headphones players bring.</p>
        </section>
      </div>
      <AmpPower sections={clickTrackSections} placement={placement} />
      <EquipmentChecklist key={venue.id} plan={plan} venueId={venue.id} placement={placement} />
    </article>
  )
}
