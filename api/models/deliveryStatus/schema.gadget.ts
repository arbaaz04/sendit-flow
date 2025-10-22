import type { GadgetModel } from "gadget-server";

// This file describes the schema for the "deliveryStatus" model
export const schema: GadgetModel = {
  type: "gadget/model-schema/v1",
  storageKey: "DeliveryStatusModel", // Placeholder, in real Gadget this is generated
  fields: {
    name: {
      type: "string",
      validations: { required: true },
      storageKey: "name",
    },
    displayName: {
      type: "string",
      validations: { required: true },
      storageKey: "displayName",
    },
    message: {
      type: "string",
      validations: { required: true },
      storageKey: "message",
    },
    isActive: {
      type: "boolean",
      default: true,
      storageKey: "isActive",
    },
  },
};