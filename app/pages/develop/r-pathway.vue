<template>
  <div>
    <PageHeader title="R Pathway">
      <p>Here is the pathway for learning and development in R.</p>
      <template #aside>
        <b-button to="/docs/r/" variant="outline-primary">
          R Documentation
        </b-button>
      </template>
    </PageHeader>

    <div>
      <b-row cols="1" cols-md="2">
        <b-col cols="12" lg="6">
          <h4>What is R?</h4>
          <b-row>
            <b-col>
              <p>
                This video is an overview of what R is and what it can do.
                Without getting into technical details, the video has a focus on
                how to get started and build your skills within PHS.
              </p>
              <p>
                This page has all resources related to R. See below for the
                training pathway, this is split into 3 sections (each link will
                take you directly to the section on this page):
              </p>
              <b-row class="mb-3">
                <b-col class="text-center grid" align-self="center">
                  <b-button variant="outline-primary" href="#get_started"
                    >Get Started</b-button
                  >
                </b-col>
                <b-col class="text-center grid" align-self="center">
                  <b-button variant="outline-primary" href="#take_it_further"
                    >Take it Further</b-button
                  >
                </b-col>
                <b-col class="text-center grid" align-self="center">
                  <b-button variant="outline-primary" href="#get_advanced"
                    >Get Advanced</b-button
                  >
                </b-col>
              </b-row>
            </b-col>
          </b-row>
        </b-col>
        <b-col cols="12" lg="6">
          <video width="100%" controls>
            <source src="/phs-r-overview.mp4" type="video/mp4" />
            <track
              kind="subtitles"
              srclang="en"
              src="/phs-r-overview_vtt_English.vtt"
              label="English"
            />
          </video>
        </b-col>
      </b-row>

      <div>
        <b-row>
          <b-col>
            <b-row>
              <b-col>
                <a id="get_started"></a>
                <h4 class="mt-5">Get Started</h4>
                <b-row cols="1" cols-md="2" cols-lg="3" class="pr-md-0 pr-lg-5">
                  <b-col
                    v-for="course in courses.filter(
                      (course) =>
                        course.tags.includes('r') &&
                        course.level == '1' &&
                        available(course),
                    )"
                    :key="course.title"
                    class="grid"
                  >
                    <div class="card-deck">
                      <b-card class="mb-4">
                        <b-card-title>
                          <NuxtLink
                            :to="'/develop/' + course.slug"
                            class="course-link"
                            >{{ course.title }}</NuxtLink
                          >
                        </b-card-title>
                        <b-card-text>
                          {{ course.description }}
                        </b-card-text>

                        <template #footer>
                          <CourseOffers :course="course" />
                        </template>
                      </b-card>
                    </div>
                  </b-col>
                </b-row>
              </b-col>
            </b-row>
            <b-row>
              <b-col>
                <a id="take_it_further"></a>
                <h4 class="mt-5">Take it Further</h4>

                <b-row cols="1" cols-md="2" cols-lg="3" class="pr-md-0 pr-lg-5">
                  <b-col
                    v-for="course in courses.filter(
                      (course) =>
                        course.tags.includes('r') &&
                        course.level == '2' &&
                        available(course),
                    )"
                    :key="course.title"
                    class="grid"
                  >
                    <div class="card-deck">
                      <b-card class="mb-4">
                        <b-card-title>
                          <NuxtLink
                            :to="'/develop/' + course.slug"
                            class="course-link"
                            >{{ course.title }}</NuxtLink
                          >
                        </b-card-title>
                        <b-card-text>
                          {{ course.description }}
                        </b-card-text>

                        <template #footer>
                          <CourseOffers :course="course" />
                        </template>
                      </b-card>
                    </div>
                  </b-col>
                </b-row>
              </b-col>
            </b-row>

            <b-row>
              <b-col>
                <a id="get_advanced"></a>
                <h4 class="mt-5">Get Advanced</h4>

                <b-row cols="1" cols-md="2" cols-lg="3" class="pr-md-0 pr-lg-5">
                  <b-col
                    v-for="course in courses.filter(
                      (course) =>
                        course.tags.includes('r') &&
                        course.level == '3' &&
                        available(course),
                    )"
                    :key="course.title"
                    class="grid"
                  >
                    <div class="card-deck">
                      <b-card class="mb-4">
                        <b-card-title>
                          <NuxtLink
                            :to="'/develop/' + course.slug"
                            class="course-link"
                            >{{ course.title }}</NuxtLink
                          >
                        </b-card-title>
                        <b-card-text>
                          {{ course.description }}
                        </b-card-text>

                        <template #footer>
                          <CourseOffers :course="course" />
                        </template>
                      </b-card>
                    </div>
                  </b-col>
                </b-row>
              </b-col>
            </b-row>

            <b-row>
              <b-col>
                <h4 class="mt-5">Related Technologies</h4>

                <b-row cols="1" cols-md="2" cols-lg="3" class="pr-md-0 pr-lg-5">
                  <b-col
                    v-for="course in courses.filter((course) =>
                      course.related.includes('r'),
                    )"
                    :key="course.title"
                    class="grid"
                  >
                    <div class="card-deck">
                      <b-card class="mb-4">
                        <b-card-title>
                          <NuxtLink
                            :to="'/develop/' + course.slug"
                            class="course-link"
                          >
                            {{ course.title }}
                          </NuxtLink>
                        </b-card-title>
                        <b-card-text>
                          {{ course.description }}
                        </b-card-text>

                        <template #footer>
                          <CourseOffers :course="course" />
                        </template>
                      </b-card>
                    </div>
                  </b-col>
                </b-row>
              </b-col>
            </b-row>
          </b-col>
        </b-row>
      </div>
    </div>
  </div>
</template>

<script>
import { available } from "~~/lib/catalogue/course.mjs";
import { courses } from "#catalogue";

export default {
  data() {
    return { courses };
  },
  methods: { available },
};
</script>

<style>
.filter-row {
  display: flex;
  align-items: center;
}

input.search {
  min-width: 120px;
  flex-grow: 1;
}

.filter {
  flex: 0 1 auto;
}

.tag-cloud {
  padding: 0 10px;
}

.tag-button {
  margin: 2px 0;
}

b-button {
  margin-top: red;
}

b-dropdown {
  margin-right: 15px;
}

.grid {
  display: grid;
}

footer {
  margin-top: 50px;
  margin-bottom: 50px;
}
</style>
