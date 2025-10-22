import { Modal, Text } from "@shopify/polaris";

interface DeleteConfirmationModalProps {
  open: boolean;
  statusDisplayName: string;
  loading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmationModal({
  open,
  statusDisplayName,
  loading = false,
  onClose,
  onConfirm,
}: DeleteConfirmationModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete Status"
      primaryAction={{
        content: "Delete",
        destructive: true,
        onAction: onConfirm,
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
        <Text variant="bodyMd" as="p">
          Are you sure you want to delete the status "{statusDisplayName}"? 
          This action cannot be undone.
        </Text>
      </Modal.Section>
    </Modal>
  );
}