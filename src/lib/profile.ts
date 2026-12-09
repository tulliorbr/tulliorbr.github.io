import data from '../../data/linkedin.json'
import { ProfileSchema, type Profile } from './schema'

export function loadProfile(): Profile {
  return ProfileSchema.parse(data)
}
