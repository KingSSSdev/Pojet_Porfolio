// Minimal, dependency-free input validation.
// Only fields declared in the spec are ever returned, so request bodies can
// never write columns we did not explicitly allow (no mass-assignment).

// Links end up in href/src attributes: only allow https, local dev, or our own paths.
// This blocks javascript: and data: URLs.
const URL_RE = /^(https:\/\/[^\s]+|http:\/\/localhost(:\d+)?[^\s]*|\/assets\/[^\s]+|\/api\/[^\s]+)$/i;

export class ValidationError extends Error {
  constructor(details) {
    super('Validation failed');
    this.status = 400;
    this.details = details;
  }
}

export function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function parseValue(spec, v) {
  switch (spec.type) {
    case 'string':
    case 'text': {
      if (typeof v !== 'string') return { error: 'must be a string' };
      const s = v.trim();
      const max = spec.max ?? (spec.type === 'text' ? 5000 : 200);
      if (s.length > max) return { error: `must be at most ${max} characters` };
      return { value: s };
    }
    case 'url': {
      if (typeof v !== 'string') return { error: 'must be a string' };
      const s = v.trim();
      if (s.length > 500 || !URL_RE.test(s)) return { error: 'must be a valid https URL' };
      return { value: s };
    }
    case 'date': {
      if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { error: 'must be YYYY-MM-DD' };
      if (Number.isNaN(Date.parse(v))) return { error: 'must be a valid date' };
      return { value: v };
    }
    case 'bool':
      return typeof v === 'boolean' ? { value: v } : { error: 'must be true or false' };
    case 'enum':
      return spec.values.includes(v) ? { value: v } : { error: `must be one of: ${spec.values.join(', ')}` };
    case 'stringArray': {
      if (!Array.isArray(v) || v.length > 12) return { error: 'must be an array of at most 12 items' };
      const items = [];
      for (const item of v) {
        if (typeof item !== 'string' || !item.trim() || item.trim().length > 40) {
          return { error: 'items must be non-empty strings of at most 40 characters' };
        }
        items.push(item.trim());
      }
      return { value: items };
    }
    default:
      return { error: 'unsupported field type' };
  }
}

/**
 * @param fields  { name: { type, required?, max?, values? } }
 * @param input   request body
 * @param partial true for updates: missing fields are simply left untouched
 */
export function clean(fields, input, { partial = false } = {}) {
  if (!isPlainObject(input)) throw new ValidationError({ body: 'must be a JSON object' });

  const out = {};
  const errors = {};

  for (const [name, spec] of Object.entries(fields)) {
    if (!Object.prototype.hasOwnProperty.call(input, name)) {
      if (!partial && spec.required) errors[name] = 'is required';
      continue;
    }
    const raw = input[name];

    // null or empty string means "clear this field"
    if (raw === null || raw === '') {
      if (spec.required) errors[name] = 'is required';
      else out[name] = spec.type === 'stringArray' ? [] : spec.type === 'bool' ? false : null;
      continue;
    }

    const { value, error } = parseValue(spec, raw);
    if (error) errors[name] = error;
    else out[name] = value;
  }

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return out;
}
