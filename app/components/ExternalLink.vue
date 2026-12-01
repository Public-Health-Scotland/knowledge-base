<template>
  <a
    :href="href"
    target="_blank"
    rel="noopener noreferrer"
    class="external-link"
    :aria-label="name"
    :title="name"
    aria-description=""
    ><slot
  /></a>
</template>

<script setup>
// A link to another site, which opens in a new tab and says so with an icon,
// to screen readers and in its tooltip. label: what to call it when its own
// text isn't enough ("Start"). It has to begin with that text, so people using
// speech recognition can say what they see. The empty description stops the
// tooltip being read out after the name, which is the same.
import { computed, useSlots } from "vue";
import { newTab } from "~~/lib/external-links.mjs";

const props = defineProps({
  href: { type: String, required: true },
  label: { type: String, default: "" },
});
const slots = useSlots();

const textOf = (nodes) =>
  nodes
    .map(({ children }) => {
      if (Array.isArray(children)) return textOf(children);
      return typeof children === "string" ? children : "";
    })
    .join(" ");

const name = computed(() => newTab(props.label || textOf(slots.default())));
</script>
