import {
  Modal,
  FormLayout,
  TextField,
  Select,
  Banner,
  Text,
  Card,
  List,
} from "@shopify/polaris";
import { statusOptions, statusDisplayNames } from "../constants";
import { getVariableDescriptions } from "../utils/messageVariables";

interface StatusFormModalProps {
  open: boolean;
  mode: "create" | "edit";
  selectedStatus: string;
  customMessage: string;
  error: string;
  loading?: boolean;
  availableStatusOptions?: typeof statusOptions;
  editingStatusDisplayName?: string;
  onClose: () => void;
  onSubmit: () => void;
  onStatusChange: (value: string) => void;
  onMessageChange: (value: string) => void;
}

export function StatusFormModal({
  open,
  mode,
  selectedStatus,
  customMessage,
  error,
  loading = false,
  availableStatusOptions,
  editingStatusDisplayName,
  onClose,
  onSubmit,
  onStatusChange,
  onMessageChange,
}: StatusFormModalProps) {
  const isCreate = mode === "create";
  const variableDescriptions = getVariableDescriptions();
  
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isCreate ? "Create New Status" : "Edit Status"}
      primaryAction={{
        content: isCreate ? "Create" : "Update",
        onAction: onSubmit,
        loading: loading,
      }}
      secondaryActions={[
        {
          content: "Cancel",
          onAction: onClose,
          disabled: loading,
        },
      ]}
    >
      <Modal.Section>
        <FormLayout>
          {isCreate ? (
            <Select
              label="Status Type"
              options={availableStatusOptions || statusOptions}
              value={selectedStatus}
              onChange={onStatusChange}
              placeholder="Select a status"
            />
          ) : (
            <Text variant="bodyMd" as="p">
              <strong>Status Type:</strong> {editingStatusDisplayName}
            </Text>
          )}
          
          <TextField
            label="Custom Message"
            value={customMessage}
            onChange={onMessageChange}
            multiline={4}
            placeholder="Enter the WhatsApp message for this status. Use variables like [customerName], [customerPhone], [orderName], [trackingId]"
            autoComplete="off"
            helpText="Use variables to personalize messages automatically when sending"
          />

          <Card>
            <Text variant="headingXs" as="h6">Available Variables</Text>
            <List type="bullet">
              {variableDescriptions.map(({ variable, description }) => (
                <List.Item key={variable}>
                  <Text variant="bodyMd" as="span">
                    <strong>{variable}</strong> - {description}
                  </Text>
                </List.Item>
              ))}
            </List>
          </Card>
          
          {error && (
            <Banner tone="critical">
              <Text variant="bodyMd" as="p">
                {error}
              </Text>
            </Banner>
          )}
        </FormLayout>
      </Modal.Section>
    </Modal>
  );
}