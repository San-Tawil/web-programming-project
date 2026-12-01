export const causes = [
    'Environment', 'Food support', 'Education', 'Health', 'Animal welfare',
    'Community support', 'Senior support', 'Arts and culture', 'Youth sports', 'Accessibility',
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// "YYYY-MM-DDTHH:MM" in Beirut time, comparable with plain string comparison
export function beirutNow(now = new Date()) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Beirut', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(now).map((part) => [part.type, part.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

function isRealDate(value) {
    if (!DATE.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === value;
}

const str = (value) => (typeof value === 'string' ? value.trim() : '');

// Returns { error } or { value }.
// inherited: a shift that copies cause/location/description from its opportunity.
// scheduleOptional: an existing opportunity that never had a date.
export function validateListing(input = {}, { inherited = false, scheduleOptional = false } = {}) {
    const fail = (error) => ({ error });
    const title = str(input.title);
    const description = str(input.description);
    const cause = str(input.cause);
    const location = str(input.location);
    const region = str(input.region) || location;
    const date = str(input.date);
    const startTime = str(input.startTime);
    const endTime = str(input.endTime);
    const capacity = Number(input.capacity);

    if (!['opportunity', 'shift'].includes(input.kind)) return fail('Choose opportunity or shift.');
    if (!title || title.length > 80) return fail('Enter a title of up to 80 characters.');
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
        return fail('Capacity must be a whole number from 1 to 100.');
    }
    if (!['open', 'approval'].includes(input.signup)) return fail('Choose open signup or approval required.');

    if (!inherited) {
        if (!causes.includes(cause)) return fail('Choose a valid cause.');
        if (!location || location.length > 100) return fail('Enter a location of up to 100 characters.');
        if (!description || description.length > 300) return fail('Enter a description of up to 300 characters.');
    }

    const hasSchedule = Boolean(date || startTime || endTime);
    if (hasSchedule || !scheduleOptional) {
        if (!isRealDate(date)) return fail('Enter a valid date.');
        if (!TIME.test(startTime) || !TIME.test(endTime)) return fail('Enter valid start and end times.');
        if (endTime <= startTime) return fail('End time must be after the start time.');
        if (`${date}T${startTime}` <= beirutNow()) return fail('Choose a date and start time in the future.');
    }

    return {
        value: {
            kind: input.kind, title, description, cause, location, region, capacity, signup: input.signup,
            ...(hasSchedule && { date: new Date(`${date}T00:00:00.000Z`), startTime, endTime }),
        },
    };
}