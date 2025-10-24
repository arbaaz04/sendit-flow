import {
  BlockStack,
  Text,
  Box,
  EmptyState,
  Spinner,
  InlineStack,
} from "@shopify/polaris";
import { StatusCard } from "./StatusCard";

interface Status {
  id: string;
  name: string;
  displayName: string;
  message: string;
  isActive: boolean;
}

interface StatusListProps {
  statuses: Status[] | undefined;
  loading: boolean;
  onEdit: (status: Status) => void;
  onDelete: (status: Status) => void;
  onToggle: (id: string, isActive: boolean) => void;
}

export function StatusList({
  statuses,
  loading,
  onEdit,
  onDelete,
  onToggle,
}: StatusListProps) {
  if (loading) {
    return (
      <Box padding="800">
        <InlineStack align="center">
          <BlockStack gap="300" align="center">
            <Spinner size="large" />
            <Text variant="bodyLg" as="p" alignment="center" tone="subdued">
              Loading delivery statuses...
            </Text>
          </BlockStack>
        </InlineStack>
      </Box>
    );
  }

  if (!statuses || statuses.length === 0) {
    return (
      <EmptyState
        heading="No delivery statuses configured yet"
        action={{
          content: "Create your first status",
          onAction: () => {}, // Handled by parent component
        }}
        image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
      >
        <Text variant="bodyMd" as="p">
          Create custom WhatsApp messages for different delivery statuses to keep your customers 
          informed about their orders automatically. Start with common statuses like "Delivered", 
          "Out for Delivery", or "Unreachable".
        </Text>
      </EmptyState>
    );
  }

  // Separate active and inactive statuses for better organization
  const activeStatuses = statuses.filter(status => status.isActive);
  const inactiveStatuses = statuses.filter(status => !status.isActive);

  return (
    <BlockStack gap="200">
      {/* Active Statuses - no header */}
      {activeStatuses.map((status) => (
        <StatusCard
          key={status.id}
          id={status.id}
          displayName={status.displayName}
          message={status.message}
          isActive={status.isActive}
          onEdit={() => onEdit(status)}
          onDelete={() => onDelete(status)}
          onToggle={onToggle}
        />
      ))}

      {/* Inactive Statuses - no header */}
      {inactiveStatuses.map((status) => (
        <StatusCard
          key={status.id}
          id={status.id}
          displayName={status.displayName}
          message={status.message}
          isActive={status.isActive}
          onEdit={() => onEdit(status)}
          onDelete={() => onDelete(status)}
          onToggle={onToggle}
        />
      ))}
    </BlockStack>
  );
}