import {
  InlineStack,
  Text,
  Button,
  BlockStack,
  Box,
} from "@shopify/polaris";
import type { IconSource } from "@shopify/polaris";
import { PlusIcon } from "@shopify/polaris-icons";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  primaryAction?: {
    content: string;
    onAction: () => void;
    disabled?: boolean;
    icon?: any;
  };
}

export function PageHeader({ title, subtitle, primaryAction }: PageHeaderProps) {
  return (
    <Box paddingBlockEnd="400">
      <InlineStack align="space-between" blockAlign="start">
        <BlockStack gap="100">
          <Text variant="headingLg" as="h1">
            {title}
          </Text>
          {subtitle && (
            <Text variant="bodyMd" as="p" tone="subdued">
              {subtitle}
            </Text>
          )}
        </BlockStack>
        
        {primaryAction && (
          <Button
            variant="primary"
            onClick={primaryAction.onAction}
            disabled={primaryAction.disabled}
            icon={primaryAction.icon}
          >
            {primaryAction.content}
          </Button>
        )}
      </InlineStack>
    </Box>
  );
}