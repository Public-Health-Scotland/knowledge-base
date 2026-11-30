<template>
  <b-list-group flush>
    <b-list-group-item
      v-if="inPerson(course)"
      class="d-flex justify-content-between align-items-center gap-2"
    >
      In-Person Course
      <a
        v-if="bookable"
        :href="course.booking"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-primary"
        >Book<span class="visually-hidden"> {{ course.title }}</span></a
      >
      <button v-else type="button" class="btn closed" disabled>
        Closed<span class="visually-hidden">
          {{ course.title }} in-person course</span
        >
      </button>
    </b-list-group-item>
    <b-list-group-item
      v-if="course.online"
      class="d-flex justify-content-between align-items-center"
    >
      Online Course
      <a
        :href="course.online"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-primary"
        >Start<span class="visually-hidden"> {{ course.title }}</span></a
      >
    </b-list-group-item>
    <b-list-group-item v-if="!available(course)" class="text-end">
      <i>Coming Soon</i>
    </b-list-group-item>
  </b-list-group>
</template>

<script setup>
// The ways to take a course.
import { computed } from "vue";
import { available, inPerson } from "~~/lib/catalogue/course.mjs";

const props = defineProps({
  course: { type: Object, required: true },
});

const bookable = computed(
  () => props.course.bookings === "open" && props.course.booking,
);
</script>

<style scoped>
/* Bootstrap fades disabled buttons, but people still need to read this one. */
.closed {
  --bs-btn-disabled-opacity: 1;
  --bs-btn-disabled-color: var(--phs-text-muted);
  --bs-btn-disabled-bg: var(--phs-liberty-10);
  --bs-btn-disabled-border-color: var(--phs-text-muted);
}
</style>
