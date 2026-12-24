export function formatPetAndPersonName(petName?: string | null, firstName?: string | null) {
  const pet = petName?.trim();
  const person = firstName?.trim();
  if (person?.toLowerCase() === 'your person') return pet ? `${pet} and your person` : 'Your person';
  if (pet && person) return `${pet} and ${person}`;
  if (pet) return `${pet} and your person`;
  return person || 'Your person';
}
