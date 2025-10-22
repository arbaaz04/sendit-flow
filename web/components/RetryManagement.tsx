import {
  Card,
  DataTable,
  Text,
  Button,
  InlineStack,
  BlockStack,
  Badge,
} from "@shopify/polaris";
import { useState } from "react";

interface RetryRecord {
  id: string;
  orderId: string;
  orderName: string;
  customerName: string;
  currentAttempt: number;
  nextRetryAt: string;
  status: string;
  lastTriggeredAt?: string;
}

interface RetryManagementProps {
  retries: RetryRecord[];
  loading: boolean;
  onRefresh: () => void;
  onCancelRetry: (retryId: string) => void;
  onProcessRetries: () => void;
}

export function RetryManagement({ 
  retries, 
  loading, 
  onRefresh, 
  onCancelRetry, 
  onProcessRetries 
}: RetryManagementProps) {
  const [processing, setProcessing] = useState(false);

  const handleProcessRetries = async () => {
    setProcessing(true);
    try {
      await onProcessRetries();
    } finally {
      setProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge tone="info">Active</Badge>;
      case 'completed':
        return <Badge tone="success">Completed</Badge>;
      case 'cancelled':
        return <Badge tone="critical">Cancelled</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getNextRetryTime = (nextRetryAt: string) => {
    const date = new Date(nextRetryAt);
    const now = new Date();
    const diff = date.getTime() - now.getTime();
    
    if (diff <= 0) {
      return "Due now";
    }
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const rows = retries.map((retry) => [
    retry.orderName,
    retry.customerName,
    `${retry.currentAttempt}/3`,
    getStatusBadge(retry.status),
    retry.status === 'active' ? getNextRetryTime(retry.nextRetryAt) : '-',
    retry.status === 'active' ? (
      <Button
        size="micro"
        onClick={() => onCancelRetry(retry.id)}
        tone="critical"
      >
        Cancel
      </Button>
    ) : '-'
  ]);

  return (
    <Card>
      <BlockStack gap="400">
        <InlineStack align="space-between">
          <Text variant="headingMd" as="h2">
            Retry Management
          </Text>
          <InlineStack gap="200">
            <Button
              onClick={handleProcessRetries}
              loading={processing}
              tone="success"
            >
              Process Due Retries Now
            </Button>
            <Button
              onClick={onRefresh}
              loading={loading}
            >
              Refresh
            </Button>
          </InlineStack>
        </InlineStack>

        <DataTable
          columnContentTypes={['text', 'text', 'text', 'text', 'text', 'text']}
          headings={['Order', 'Customer', 'Attempt', 'Status', 'Next Retry', 'Actions']}
          rows={rows}
        />

        {retries.length === 0 && !loading && (
          <Text variant="bodyMd" as="p" alignment="center">
            No retry records found.
          </Text>
        )}
      </BlockStack>
    </Card>
  );
}