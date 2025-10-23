import type { GadgetSettings } from "gadget-server";

export const settings: GadgetSettings = {
  type: "gadget/settings/v1",
  frameworkVersion: "v1.4.0",
  plugins: {
    connections: {
      shopify: {
        apiVersion: "2025-10",
        enabledModels: ["shopifyFulfillment", "shopifyOrder"],
        type: "partner",
        scopes: [
          "read_orders",
          "write_orders",
          "read_customers",
          "write_customers",
          "read_fulfillments",
          "write_fulfillments",
          "read_metaobject_definitions",
          "read_metaobjects",
          "write_metaobject_definitions",
          "write_metaobjects",
        ],
      },
    },
  },
};
