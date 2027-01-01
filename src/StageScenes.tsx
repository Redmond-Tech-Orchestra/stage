import { Fragment } from 'react'
import { scenesForVenue, type StageScene } from './StageProgram'
import type { VenueId } from './Venues'

export default function SceneSelector({
  venue,
  scene,
  onChange,
}: {
  venue: VenueId
  scene: StageScene
  onChange: (scene: StageScene) => void
}) {
  const options = scenesForVenue(venue)
  return (
    <label className="scene-selector">
      Scene
      <select value={scene} onChange={(event) => {
        const selected = options.find(({ value }) => value === event.target.value)
        if (selected) onChange(selected.value)
      }}>
        {options.map((option) => (
          <Fragment key={option.value}>
            {'afterIntermission' in option && <option value="intermission" disabled>Intermission</option>}
            <option value={option.value}>{option.label}</option>
          </Fragment>
        ))}
      </select>
    </label>
  )
}
