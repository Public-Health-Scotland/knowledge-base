export const inPerson = (course) => course.type.includes("In-Person Course");

// An online course with nowhere to take it is still to come. In-person courses
// always show, as their materials can be used when they aren't running.
export const available = (course) => Boolean(course.online || inPerson(course));

// Whether a course or resource matches a search. A single letter only matches
// a whole tag, so "r" finds R.
export const matches = ({ title, description, tags }, search) => {
  const text = search.toLowerCase();
  if (text.length === 1) return tags.includes(text);
  return [title, description, ...tags].some((value) =>
    value.toLowerCase().includes(text),
  );
};
