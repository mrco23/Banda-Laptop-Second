// Shared-element names: the same name on the catalog card and on /unit/:id makes
// React's <ViewTransition> morph one into the other when navigating between them.
export const unitPhotoTransitionName = (id) => `unit-photo-${id}`
export const unitTitleTransitionName = (id) => `unit-title-${id}`
