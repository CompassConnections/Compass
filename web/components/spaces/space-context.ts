import {type SpaceSlug} from 'common/spaces'
import {createContext, useContext} from 'react'

/**
 * The space whose directory is on screen, if any. The filter panel sits several components below the
 * directory and changes with it: no diet filter where everyone is vegan, "Verified only" where the
 * space verifies. A context, so those components need no new prop threaded through the ones between.
 */
export const DirectorySpaceContext = createContext<SpaceSlug | undefined>(undefined)

export const useDirectorySpace = () => useContext(DirectorySpaceContext)
