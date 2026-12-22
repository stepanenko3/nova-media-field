<template>
    <Icon :name="name" :type="solid ? 'solid' : 'outline'" />
</template>

<script setup>
// Nova 5's Icon (laravel-nova-ui) takes a Heroicons v2 `name`; the templates use the Nova 4 (v1) names.
import { computed } from "vue";
import { Icon } from "laravel-nova-ui";

const props = defineProps({
    type: { type: String, required: true },
    solid: { type: Boolean, default: false },
});

const v2Names = {
    "clipboard-copy": "clipboard-document",
    "dots-vertical": "ellipsis-vertical",
    download: "arrow-down-tray",
    "external-link": "arrow-top-right-on-square",
    refresh: "arrow-path",
};

const name = computed(() => v2Names[props.type] ?? props.type);
</script>
