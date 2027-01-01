import type { VenueId } from './Venues.ts'

const meydenbauerScenes = [
  { value: 'barber', label: 'Barber' },
  { value: 'holst', label: 'Holst' },
  { value: 'williams', label: 'Williams' },
  { value: 'korngold', label: 'Korngold' },
  { value: 'ravel', label: 'Ravel', afterIntermission: true },
  { value: 'hisaishi', label: 'Hisaishi' },
] as const

const redmondScenes = [
  { value: 'bald-mountain', label: 'Night on Bald Mountain' },
  { value: 'morning-mood', label: 'Morning Mood' },
  { value: 'masquerade', label: 'Masquerade' },
  { value: 'tchaikovsky-6', label: 'Tchaikovsky Symphony No. 6', afterIntermission: true },
] as const

export type RedmondStageScene = typeof redmondScenes[number]['value']
export type StageScene = typeof meydenbauerScenes[number]['value'] | RedmondStageScene

// The Rehearsal Room follows whichever concert is in rehearsal. Point this at the next program's
// scenes when the season moves on; Redmond keeps the Pathetique program.
const rehearsalScenes = redmondScenes

export const scenesForVenue = (venue: VenueId) =>
  venue === 'redmond' ? redmondScenes : venue === 'rehearsal' ? rehearsalScenes : meydenbauerScenes

export const stageSceneForVenue = (venue: VenueId, requested?: StageScene): StageScene => {
  const options = scenesForVenue(venue)
  return options.find(({ value }) => value === requested)?.value ?? options[0].value
}

export const stageSceneLabel = (scene: StageScene) =>
  [...meydenbauerScenes, ...redmondScenes].find(({ value }) => value === scene)?.label ?? scene
