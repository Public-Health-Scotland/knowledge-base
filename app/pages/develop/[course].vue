<template lang="html">
  <div class="">
    <PageHeader :title="course.title" />
    <b-breadcrumb class="mb-4">
      <b-breadcrumb-item to="/">Home</b-breadcrumb-item>
      <b-breadcrumb-item to="/develop">Develop</b-breadcrumb-item>
      <b-breadcrumb-item active>{{ course.title }}</b-breadcrumb-item>
    </b-breadcrumb>

    <b-row cols="1" cols-lg="2">
      <b-col cols="12" lg="8" class="pb-5">
        <h4>Description</h4>
        <p>{{ course.description }}</p>
        <span style="white-space: pre-wrap">{{ course.overview }}</span>
      </b-col>
      <b-col cols="12" lg="4">
        <b-card no-body class="mb-4">
          <CourseOffers :course="course" />
        </b-card>

        <b-card v-if="course.tags.includes('r')" class="mb-5 pathway-notice">
          <h6 class="pathway-notice">
            Part of the
            <strong
              ><NuxtLink class="pathway-notice" to="/develop/r-pathway"
                >R technology pathway</NuxtLink
              ></strong
            >
          </h6>
        </b-card>
      </b-col>
    </b-row>

    <b-row cols="1" cols-lg="2">
      <b-col cols="12" lg="8">
        <h4>Details</h4>
        <h5 class="pt-3">Prerequisites</h5>
        <p v-if="!course.prereqs.length">
          There are <strong>no</strong> prerequisites for this course.
        </p>

        <ul v-else>
          <li
            v-for="prereq in courses.filter((c) =>
              course.prereqs.includes(c.slug),
            )"
            :key="prereq.slug"
          >
            <NuxtLink :to="'/develop/' + prereq.slug">{{
              prereq.title
            }}</NuxtLink>
          </li>
        </ul>
        <h5 v-if="course.timetable" class="pt-2">In-Person Timetable</h5>
        <p v-if="course.timetable">
          This course is ran over <strong>{{ course.timetable }}</strong
          >.
        </p>
        <h5 v-if="course.materials" class="pt-2">In-Person Materials</h5>
        <p v-if="course.materials">
          <ExternalLink :href="course.materials">{{
            course.materials
          }}</ExternalLink>
        </p>
      </b-col>
    </b-row>
  </div>
</template>

<script>
import { courses } from "#catalogue";

export default {
  data() {
    return {
      courses,
    };
  },
  computed: {
    course() {
      return courses.find((course) => course.slug == this.$route.params.course);
    },
  },
  created() {
    if (!this.course) {
      throw createError({
        statusCode: 404,
        statusMessage: "Course not found",
        fatal: true,
      });
    }
  },
};
</script>

<style lang="css" scoped>
.breadcrumb {
  background-color: white;
}

.pathway-notice {
  background-color: var(--phs-purple);
  border: none;
  color: var(--phs-white);
  font-size: 1.1rem;
}
</style>
