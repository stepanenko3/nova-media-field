<template>
    <DefaultField
        :field="field"
        :errors="errors"
        :show-help-text="showHelpText"
        :full-width-content="fullWidthContent"
    >
        <template #field>
            <div class="nova-media-field">
                <div class="grid gap-4">
                    <DropZone
                        v-if="!field.readonly"
                        :attribute="field.attribute"
                        :multiple="field.multiple"
                        :disabled="field.readonly"
                        :accepted-types="field.acceptedTypes"
                        :dusk="`${field.attribute}-delete-link`"
                        :file-manager="field?.fileManager || false"
                        @fileChanged="handleFileChange"
                        @openFileManager="fileManagerState = true"
                    />

                    <Gallery
                        :value="field.value"
                        :field="field"
                        :multiple="field.multiple"
                        :readonly="field.readonly"
                        :errors="errors"
                        @input="field.value = $event"
                    />
                </div>
            </div>

            <Teleport to="body" v-if="field?.fileManager || false">
                <BrowserModal
                    :multiple="field.multiple"
                    :selecting="true"
                    v-model:state="fileManagerState"
                    @confirmSelection="confirmSelection"
                />
            </Teleport>
        </template>
    </DefaultField>
</template>

<script>
import { FormField, HandlesValidationErrors } from "laravel-nova";
import uniqid from "uniqid";
import { serialize } from "object-to-formdata";
import DropZone from "../DropZone.vue";
import { BrowserModal } from "@vendor/stepanenko3/nova-filemanager/dist/js/package.js";

export default {
    mixins: [FormField, HandlesValidationErrors],

    props: ["resourceName", "resourceId", "field"],

    components: {
        BrowserModal,
        DropZone,
    },

    data: () => ({
        originalValue: null,
        fileManagerState: false,
    }),

    created() {
        this.field.value = this.field.value || [];
    },

    mounted() {
        this.originalValue = this.field.value.slice();
    },

    methods: {
        async confirmSelection(files) {
            // Files picked in nova-filemanager are downloaded and uploaded like dropped files.
            // (Before, the promises themselves were also added as files.)
            const orderStart = this.nextOrder();

            const payloads = await Promise.all(
                files.map(async (file, index) => ({
                    id: uniqid(),
                    file_name: file.name,
                    mime_type: file.mime,
                    size: file.size,
                    order_column: orderStart + index,
                    created_at: new Date(file.lastModifiedAt).toISOString(),
                    updated_at: new Date(file.lastModifiedAt).toISOString(),
                    conversion: {
                        original: file.url,
                    },
                    generated_conversions: {},
                    custom_properties: {
                        source: "media",
                        path: file.url,
                    },
                    markForUpload: true,
                    file: new File([await fetch(file.url).then((r) => r.blob())], file.name, {
                        type: file.mime,
                    }),
                })),
            );

            this.addFiles(payloads);
        },

        nextOrder() {
            return this.field.value.length > 0
                ? Math.max(...this.field.value.map((o) => Number(o.order_column) || 0)) + 1
                : 1;
        },

        addFiles(payloads) {
            if (this.field.multiple) {
                this.field.value.push(...payloads);
            } else {
                this.field.value = payloads.slice(-1);
            }
        },

        handleFileChange(newFiles) {
            const orderStart = this.nextOrder();

            this.addFiles(
                Array.from(newFiles).map((file, index) => ({
                    id: uniqid(),
                    file_name: file.name,
                    mime_type: file.type,
                    size: file.size,
                    // Each new file gets its own position (they all had the same one).
                    order_column: orderStart + index,
                    created_at: new Date(file.lastModified).toISOString(),
                    updated_at: new Date(file.lastModified).toISOString(),
                    conversion: {
                        original: URL.createObjectURL(file),
                    },
                    custom_properties: file.custom_properties || {},
                    generated_conversions: {},
                    markForUpload: true,
                    file: file,
                })),
            );
        },

        getCustomProperties(file) {
            return (this.field.customPropertiesFields || []).reduce(
                (properties, { attribute: property }) => {
                    const value = file?.custom_properties
                        ? file.custom_properties[property]
                        : null;

                    if (value !== null) {
                        properties[property] = value;
                    }

                    return properties;
                },
                {}
            );
        },

        fill(formData) {
            const data = {};

            this.field.value.forEach((file) => {
                const request = {
                    id: file.id,
                    order: file.order_column,
                    custom_properties: this.getCustomProperties(file),
                };

                if (file.markForUpload && !file.error) {
                    request.file = file.file;
                }

                data[request.id] = request;
            });

            this.originalValue.forEach((originalFile) => {
                const index = this.field.value.findIndex(
                    (file) =>
                        originalFile.id === file.id && !file?.markForUpload
                );

                if (index === -1) {
                    data[originalFile.id] = {
                        id: originalFile.id,
                        delete: true,
                    };
                }
            });

            serialize(
                {
                    [`${this.field.attribute}`]: data,
                },
                {},
                formData
            );
        },
    },
};
</script>
