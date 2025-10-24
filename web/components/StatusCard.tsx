import {
  Card,
  Text,
  InlineStack,
  Button,
  BlockStack,
  Badge,
  Box,
  ButtonGroup,
} from "@shopify/polaris";

interface StatusCardProps {
  id: string;
  displayName: string;
  message: string;
  isActive: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: (id: string, isActive: boolean) => void;
}

export function StatusCard({
  id,
  displayName,
  message,
  isActive,
  onEdit,
  onDelete,
  onToggle,
}: StatusCardProps) {
  // Determine if this is a retry status (only show badge for 2 and 3)
  const isAutoRetryStatus = displayName.toLowerCase().includes('unreachable') && 
                           (displayName.includes('2') || displayName.includes('3'));
  
  return (
    <Card>
      <Box padding="300">
        <InlineStack align="space-between" blockAlign="start">
          {/* Left side - Status info */}
          <BlockStack gap="150">
            <InlineStack gap="200" blockAlign="center">
              <Text variant="headingSm" as="h3">
                {displayName}
              </Text>
              {isAutoRetryStatus && (
                <Badge tone="magic" size="small">
                  Auto After 1 Day
                </Badge>
              )}
              {!isActive && (
                <Badge tone="critical" size="small">
                  Inactive
                </Badge>
              )}
            </InlineStack>
            
            <Text variant="bodySm" as="p" tone="subdued">
              {message || "No message configured"}
            </Text>
          </BlockStack>
          
          {/* Right side - Actions */}
          <InlineStack gap="200">
            <ButtonGroup variant="segmented">
              <Button 
                size="slim" 
                variant={isActive ? "primary" : "tertiary"} 
                onClick={() => onToggle(id, !isActive)}
              >
                {isActive ? "Enabled" : "Disabled"}
              </Button>
            </ButtonGroup>
            <Button 
              size="slim" 
              variant="tertiary" 
              onClick={onEdit}
            >
              Edit
            </Button>
            <Button 
              size="slim" 
              variant="tertiary" 
              tone="critical" 
              onClick={onDelete}
            >
              Delete
            </Button>
          </InlineStack>
        </InlineStack>
      </Box>
    </Card>
  );
}