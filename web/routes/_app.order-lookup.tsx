import React from "react";
import { Page, Layout, BlockStack } from "@shopify/polaris";
import { OrderLookupCard } from "../components/OrderLookupCard";

/**
 * Order Lookup page - allows users to search for order details by tracking ID
 */
export default function OrderLookup() {
  const handleOrderFound = (orderDetails: any) => {
    console.log("Order found:", orderDetails);
    // You can add additional logic here, such as:
    // - Displaying a success message
    // - Saving the order to local state
    // - Triggering WhatsApp message functionality
  };

  return (
    <Page
      title="Order Lookup"
      subtitle="Find order details using tracking ID, order name, or order number"
    >
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            <OrderLookupCard onOrderFound={handleOrderFound} />
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}