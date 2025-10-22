import { Banner, Text, InlineStack } from "@shopify/polaris";

interface SetupBannerProps {
  show: boolean;
}

export function SetupBanner({ show }: SetupBannerProps) {
  if (!show) return null;

  return (
    <Banner tone="warning">
      <div>
        <Text variant="bodyMd" as="p">
          <strong>Setup Required:</strong> The DeliveryStatus model needs to be created in your Gadget dashboard.
        </Text>
        <Text variant="bodySm" as="p" tone="subdued">
          Please go to your Gadget app dashboard and create a model named "DeliveryStatus" with the following fields:
          name (string), displayName (string), message (string), isActive (boolean).
        </Text>
      </div>
    </Banner>
  );
}