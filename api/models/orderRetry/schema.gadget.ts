import type { GadgetModel } from "gadget-server";

// This file describes the schema for the "orderRetry" model
export const schema: GadgetModel = {
  type: "gadget/model-schema/v1",
  storageKey: "OrderRetryModel",
  fields: {
    orderId: {
      type: "string",
      validations: { required: true, unique: true },
      storageKey: "orderId",
    },
    orderGid: {
      type: "string",
      validations: { required: true },
      storageKey: "orderGid",
    },
    orderName: {
      type: "string",
      validations: { required: true },
      storageKey: "orderName",
    },
    customerName: {
      type: "string",
      validations: { required: true },
      storageKey: "customerName",
    },
    customerPhone: {
      type: "string",
      storageKey: "customerPhone",
    },
    trackingId: {
      type: "string",
      validations: { required: true },
      storageKey: "trackingId",
    },
    currentAttempt: {
      type: "number",
      default: 1,
      validations: { required: true, numberRange: { min: 1, max: 3 } },
      storageKey: "currentAttempt",
    },
    nextRetryAt: {
      type: "dateTime",
      validations: { required: true },
      storageKey: "nextRetryAt",
    },
    status: {
      type: "enum",
      options: ["active", "completed", "cancelled"],
      default: "active",
      validations: { required: true },
      storageKey: "status",
    },
    lastTriggeredAt: {
      type: "dateTime",
      storageKey: "lastTriggeredAt",
    },
  },
};