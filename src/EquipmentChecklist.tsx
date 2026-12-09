import { useMemo, useState } from 'react'
import { createAmpPowerLayout } from './AmpPowerLayout'
import type { Placement } from './CrossroadsRoom'
import {
  clickTrackInventory,
  clickTrackSourceFeeds,
  feedCordFeet,
  type createClickTrackPlan,
} from './ClickTrackPlan'

type Plan = ReturnType<typeof createClickTrackPlan>
type ChecklistItem = { id: string; label: string; detail?: string; legacyIds?: string[]; previousGroupIds?: string[] }
type ChecklistGroup = { id: string; title: string; items: ChecklistItem[] }
type ChecklistState = { checked: string[]; error: string | null }

const oldAmpIds = ['amp-strings', 'amp-winds', 'amp-brass']
const ampItemId = 'headphone-amps'
const oldReceiverIds = Array.from({ length: 6 }, (_, index) => `receiver-${index + 1}`)
const oldSplitterIds = ['splitters-used', 'splitters-spare']

const loadChecklist = (key: string, groups: ChecklistGroup[]): ChecklistState => {
  if (typeof window === 'undefined') return { checked: [], error: null }
  try {
    const stored = window.sessionStorage.getItem(key)
    if (stored === null) return { checked: [], error: null }
    const checked: unknown = JSON.parse(stored)
    if (!Array.isArray(checked) || !checked.every((id): id is string => typeof id === 'string')) {
      throw new Error('Expected an array of checklist item IDs.')
    }
    const previousGroups = groups.flatMap(({ items }) => items.flatMap(({ previousGroupIds }) => previousGroupIds ?? []))
    const migrated = checked.filter((id) =>
      !id.startsWith('reach-') && !id.startsWith('connection-') && !id.startsWith('power-feed-') && !id.startsWith('power-run-') && !id.startsWith('strip-')
      && !previousGroups.includes(id)
      && ![...oldAmpIds, 'transmitter', ...oldReceiverIds, 'cart', 'violin-speaker', 'verify-inputs', 'amp-adapters', 'laptop', 'laptop-charger', 'wireless-power', 'outlets', 'wireless-receivers-tested', 'sound-check',
        ...oldSplitterIds, 'extra-extensions', 'listening-shortage'].includes(id))
    const migrate = (id: string, oldIds: string[]) => {
      if (oldIds.every((oldId) => checked.includes(oldId)) && !migrated.includes(id)) migrated.push(id)
    }
    migrate(ampItemId, oldAmpIds)
    migrate('wireless-equipment', ['transmitter', ...oldReceiverIds])
    migrate('splitters-5way', oldSplitterIds)
    migrate('laptop-with-charger', ['laptop', 'laptop-charger'])
    groups.flatMap(({ items }) => items).forEach(({ id, legacyIds, previousGroupIds }) => {
      if (legacyIds?.length) migrate(id, legacyIds)
      if (previousGroupIds?.length) migrate(id, previousGroupIds)
    })
    return { checked: migrated, error: null }
  } catch (error) {
    console.error(`Could not read equipment checklist "${key}".`, error)
    return { checked: [], error: 'Could not load saved checkmarks. Browser session storage may be unavailable or the saved checklist may be invalid.' }
  }
}

const powerRunsFor = (strips: ReturnType<typeof createAmpPowerLayout>['strips']) =>
  strips.flatMap((strip) => [
    {
      legacyId: `power-feed-${strip.id}`,
      length: strip.feed.fits ? feedCordFeet : Math.ceil(strip.feed.reachFeet),
      optional: false, feed: true,
      detail: `${strip.outlet.label} to ${strip.label}: ${strip.feed.reachFeet} ft planned run${strip.feed.fits ? '' : `; the ${feedCordFeet} ft cord is too short`}`,
    },
    ...strip.runs.filter(({ cordFeet }) => cordFeet !== 0).map((run) => ({
      legacyId: `power-run-${run.id}`,
      length: run.cordFeet ?? Math.ceil(run.reachFeet),
      optional: Boolean(run.optional), feed: false,
      detail: `${run.label}${run.optional ? ' (optional)' : ''}: ${run.reachFeet} ft needed beyond the device power lead${run.optional ? '; include a compatible camera USB charger and cable' : ''}`,
    })),
  ])

const checklistGroups = (plan: Plan, placement?: Placement): ChecklistGroup[] => {
  const { clickTrackSections: sections, clickTrackTotals: totals,
    clickTrackTransmitterFeed: transmitter, clickTrackExtensionBuckets: buckets } = plan
  const { strips } = createAmpPowerLayout(sections, placement)
  const powerRuns = powerRunsFor(strips)
  const defaultRuns = powerRunsFor(createAmpPowerLayout(sections).strips)
  const powerLengths = [...new Set(powerRuns.map(({ length }) => length))]
    .sort((a, b) => b - a)
  const powerItems: ChecklistItem[] = powerLengths.map((length) => {
    const runs = powerRuns.filter((run) => run.length === length)
    const hasOptional = runs.some(({ optional }) => optional)
    const hasRequired = runs.some(({ optional }) => !optional)
    const mixed = hasOptional && hasRequired
    const defaultGroup = defaultRuns.filter((run) => run.length === length)
    const sameQuantity = defaultGroup.length === runs.length
      && defaultGroup.some(({ optional }) => optional) === hasOptional
      && defaultGroup.some(({ optional }) => !optional) === hasRequired
    const baseId = `power-cord-${length}${mixed ? '-all' : hasOptional ? '-optional' : ''}`
    return {
      id: sameQuantity ? baseId : `${baseId}-qty-${runs.length}`,
      label: `${hasOptional && !hasRequired ? 'Optional: ' : ''}${runs.length} x ${length} ft${runs.some(({ feed }) => feed) ? ' heavy-duty 14 AWG' : ''} power extension${runs.length === 1 ? '' : 's'}`,
      detail: `${runs.map(({ detail }) => detail).join('. ')}.${runs.some(({ feed }) => feed) ? ' A strip with its own long cord is an alternative; confirm venue rules.' : ''}`,
      ...(sameQuantity ? { legacyIds: runs.map(({ legacyId }) => legacyId) } : {}),
      ...(mixed && sameQuantity ? { previousGroupIds: [`power-cord-${length}`, `power-cord-${length}-optional`] } : {}),
    }
  })
  return [
    {
      id: 'equipment', title: 'Core equipment',
      items: [
        { id: 'laptop-with-charger', label: '1 laptop and charger', detail: 'Have click playback ready and send the click to both playback channels.' },
        { id: 'interface', label: `1 ${clickTrackInventory.audioInterface}` },
        { id: ampItemId, label: `${clickTrackInventory.headphoneAmps} x headphone amps`,
          detail: `${sections.map(({ label }) => label).join(', ')}.` },
        { id: 'wireless-equipment',
          label: `${clickTrackInventory.wirelessTransmitters} x wireless transmitter and ${clickTrackInventory.wirelessReceivers} x receivers` },
      ],
    },
    {
      id: 'recording', title: 'Recording and camera equipment',
      items: [
        { id: 'camera-equipment', label: 'Camera equipment' },
        { id: 'zoom-recorder-mics', label: '1 Zoom recorder and our pair of microphones',
          detail: 'These are separate from the 15 microphones the recording engineer brings.' },
      ],
    },
    {
      id: 'patch', title: 'Patch cables',
      items: [
        { id: 'usb', label: '1 USB-C data cable: laptop to 4th-generation Focusrite Scarlett 2i2',
          detail: 'Check the laptop port; bring a USB-C adapter or compatible USB-A data cable if needed.' },
        ...sections.map((section) => {
          const feed = clickTrackSourceFeeds.find(({ amp }) => amp === section.id)!
          return {
            id: `patch-${section.id}`,
            label: `1 x 1/4 in cable, at least ${section.cableEstimateFeet} ft`,
            detail: `${feed.output} to ${section.label.toLowerCase()} amp. Estimated route: ${section.cableEstimateFeet} ft; amp in ${feed.ampMode} mode.`,
          }
        }),
        { id: 'patch-transmitter', label: '1 short 3.5 mm TRS stereo male-to-male cable',
          detail: `${transmitter.amp} amp output ${transmitter.channel} to wireless transmitter. Start the output volume low.` },
      ],
    },
    {
      id: 'distribution', title: 'Headphone extensions and splitters',
      items: [
        ...buckets.map((bucket) => ({
          id: `extensions-${bucket.lengthLabel}`,
          label: `${bucket.count} x ${bucket.lengthLabel} headphone extensions`,
          detail: `3.5 mm TRS stereo male-to-female. ${bucket.feeds.length} for shared feeds, ${bucket.listeners.length} for players, ${bucket.spare} spare.`,
        })),
        { id: 'splitters-5way', label: `${totals.splittersAvailable} five-way splitters`,
          detail: `${totals.splitters} used for the mapped hubs; ${Math.max(0, totals.splittersAvailable - totals.splitters)} spare.` },
      ],
    },
    {
      id: 'listening', title: 'Listening sets',
      items: [
        { id: 'headphones', label: `${clickTrackInventory.headphones.count} headphones with ${clickTrackInventory.headphones.cordMeters} m cords` },
        { id: 'earbuds', label: `${clickTrackInventory.earbuds.count} earbuds with ${clickTrackInventory.earbuds.cordMeters} m cords`,
          detail: 'Count and test before use.' },
        { id: 'conductor-cord', label: "Conductor's own headphones and confirmed long cord" },
      ],
    },
    {
      id: 'power', title: 'Power and floor safety',
      items: [
        { id: 'power-strips', label: `${strips.length} x surge-protected 6-outlet power strips`,
          detail: strips.map(({ label }) => label).join('; ') + '.',
          legacyIds: strips.map(({ id }) => `strip-${id}`) },
        ...powerItems,
        { id: 'tape', label: 'Gaffer tape or cable ramps for floor runs and walkways' },
      ],
    },
    {
      id: 'spares', title: 'Optional spares',
      items: [
        { id: 'spare-patches', label: 'Spare compatible 1/4 in and 3.5 mm audio cables' },
        { id: 'adapters', label: 'Compatible 1/4 in / 3.5 mm stereo adapters, if needed by your listening sets' },
      ],
    },
  ]
}

export default function EquipmentChecklist({ plan, venueId, placement }: { plan: Plan; venueId: string; placement?: Placement }) {
  const groups = useMemo(() => checklistGroups(plan, placement), [plan, placement])
  const storageKey = `equipment-checklist:v1:${venueId}`
  const [state, setState] = useState(() => loadChecklist(storageKey, groups))
  const items = groups.flatMap(({ items }) => items)
  const checkedCount = items.filter(({ id }) => state.checked.includes(id)).length
  const update = (checked: string[], clear = false) => {
    let error = null
    try {
      if (clear) window.sessionStorage.removeItem(storageKey)
      else window.sessionStorage.setItem(storageKey, JSON.stringify(checked))
    } catch (cause) {
      console.error(`Could not ${clear ? 'clear' : 'save'} equipment checklist "${storageKey}".`, cause)
      error = 'Checkmarks changed on this page but could not be saved to session storage. They may change after reloading.'
    }
    setState({ checked, error })
  }

  return (
    <details className="click-wiring-checklist" open>
      <summary>Equipment checklist ({checkedCount}/{items.length} checked)</summary>
      <div className="equipment-checklist-toolbar">
        <p>Check items as you inventory them, then use Clear all to reuse this as your day-of packing list.
          Check a quantity only when the full quantity is accounted for.</p>
        <button type="button" disabled={checkedCount === 0 && !state.error} onClick={() => update([], true)}>Clear all</button>
      </div>
      <p>Checkmarks survive reloads and navigation in this browser tab using session storage, not permanent storage.
        Closing the tab ends the session. Checking an item does not change the equipment inventory or cable allocation.</p>
      {state.error && <p role="alert">{state.error}</p>}
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`checklist-${group.id}`}>
          <h2 id={`checklist-${group.id}`}>{group.title}</h2>
          <ul className="equipment-checklist-items">
            {group.items.map((item) => (
              <li key={item.id}>
                <label>
                  <input type="checkbox" checked={state.checked.includes(item.id)} data-checklist-item={item.id}
                    onChange={(event) => update(event.target.checked
                      ? [...state.checked, item.id] : state.checked.filter((id) => id !== item.id))} />
                  <span>{item.label}{item.detail && <small>{item.detail}</small>}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </details>
  )
}
