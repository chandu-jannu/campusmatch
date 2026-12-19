import { HttpError } from '../middleware/error.js';

const PUBLIC_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com',
  'live.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'aol.com',
  'rediffmail.com', 'mail.com', 'zoho.com', 'gmx.com',
]);
const SECOND_LEVEL = new Set(['ac', 'edu', 'co', 'org', 'gov']);

/** "riya@cs.iitb.ac.in" -> "iitb.ac.in". Students on the same domain share a campus. */
export function collegeFromEmail(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  if (!domain || PUBLIC_DOMAINS.has(domain)) {
    throw new HttpError(400, 'Please sign up with your college email address');
  }
  const parts = domain.split('.');
  const keep = parts.length >= 3 && SECOND_LEVEL.has(parts[parts.length - 2]) ? 3 : 2;
  return parts.slice(-keep).join('.');
}

/** "iitb.ac.in" -> "IITB", "stanford.edu" -> "Stanford" */
export function collegeLabel(key) {
  const first = key.split('.')[0];
  return first.length <= 5 ? first.toUpperCase() : first[0].toUpperCase() + first.slice(1);
}
