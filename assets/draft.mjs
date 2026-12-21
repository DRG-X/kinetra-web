const kinds = new Set(['Early access', 'Contact', 'Feedback']);

export function prepareDraft(kind, description, product = 'RosLens') {
  const details = typeof description === 'string' ? description.trim() : '';
  if (!kinds.has(kind) || details.length === 0 || details.length > 2000) return null;
  return `${kind} request for ${product}\n\n${details}`;
}
