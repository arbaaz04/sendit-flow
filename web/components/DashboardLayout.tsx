import {
  Page,
  Layout,
  Card,
  BlockStack,
  Text,
  Banner,
  Box,
  Divider,
} from "@shopify/polaris";
import { PlusIcon } from "@shopify/polaris-icons";
import { PageHeader } from "./PageHeader";
import { SetupBanner } from "./SetupBanner";
import { StatusList } from "./StatusList";

interface Status {
  id: string;
  name: string;
  displayName: string;
  message: string;
  isActive: boolean;
}

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  statuses: Status[] | undefined;
  loading: boolean;
  error: any;
  isApiAvailable: boolean;
  onCreateClick: () => void;
  onEditStatus: (status: Status) => void;
  onDeleteStatus: (status: Status) => void;
  onToggleStatus: (id: string, isActive: boolean) => void;
}

export function DashboardLayout({
  title,
  subtitle,
  statuses,
  loading,
  error,
  isApiAvailable,
  onCreateClick,
  onEditStatus,
  onDeleteStatus,
  onToggleStatus,
}: DashboardLayoutProps) {
  return (
    <Page>
      <Layout>
        <Layout.Section>
          <PageHeader
            title={title}
            subtitle={subtitle}
            primaryAction={{
              content: "Add New",
              onAction: onCreateClick,
              disabled: !isApiAvailable,
              icon: PlusIcon,
            }}
          />
        </Layout.Section>

        <Layout.Section>
          <BlockStack gap="400">
            <SetupBanner show={!isApiAvailable} />
            
            {error && (
              <Banner tone="critical">
                <Text variant="bodyMd" as="p">
                  Error loading delivery statuses: {String(error)}
                </Text>
              </Banner>
            )}

            {/* Main Content */}
            <Card>
              <Box padding="400">
                <BlockStack gap="300">
                  <BlockStack gap="100">
                    <Text variant="headingMd" as="h2">
                      WhatsApp Notification Messages
                    </Text>
                    <Text variant="bodyMd" as="p" tone="subdued">
                      Configure custom messages for different delivery statuses. Messages will be sent automatically via WhatsApp when order statuses are updated.
                    </Text>
                  </BlockStack>
                  
                  <Divider />
                  
                  <StatusList
                    statuses={statuses}
                    loading={loading}
                    onEdit={onEditStatus}
                    onDelete={onDeleteStatus}
                    onToggle={onToggleStatus}
                  />
                </BlockStack>
              </Box>
            </Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}