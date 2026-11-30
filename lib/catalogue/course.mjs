export const inPerson = (course) => course.type.includes("In-Person Course");

// An online course with nowhere to take it is still to come. In-person courses
// always show, as their materials can be used when they aren't running.
export const available = (course) => Boolean(course.online || inPerson(course));
