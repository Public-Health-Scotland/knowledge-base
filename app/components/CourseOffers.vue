<template>
  <b-list-group flush>
    <b-list-group-item
      v-if="inPerson(course)"
      class="d-flex justify-content-between align-items-center gap-2"
    >
      <span>
        In-Person Course
        <span v-if="!bookable" class="d-block small"
          >Not currently running</span
        >
      </span>
      <a
        v-if="bookable"
        :href="course.booking"
        target="_blank"
        rel="noopener noreferrer"
        class="btn btn-primary"
        >Book<span class="visually-hidden"> {{ course.title }}</span></a
      >
      <a
        v-else-if="materials && course.materials"
        :href="course.materials"
        target="_blank"
        rel="noopener noreferrer"
        >Materials<span class="visually-hidden">
          for {{ course.title }}</span
        ></a
      >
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
// The ways to take a course. materials: link to an in-person course's
// materials here, for places that don't show them elsewhere.
import { computed } from "vue";
import { available, inPerson } from "~~/lib/catalogue/course.mjs";

const props = defineProps({
  course: { type: Object, required: true },
  materials: { type: Boolean, default: true },
});

const bookable = computed(
  () => props.course.bookings === "open" && props.course.booking,
);
</script>
