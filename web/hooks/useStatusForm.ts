import { statusOptions, statusDisplayNames } from "../constants";

interface Status {
  id: string;
  name: string;
  displayName: string;
  message: string;
  isActive: boolean;
}

interface UseStatusFormProps {
  statuses: Status[] | undefined;
  selectedStatus: string;
  customMessage: string;
  editingStatus: Status | null;
  createStatus: (data: {
    name: string;
    displayName: string;
    message: string;
    isActive: boolean;
  }) => Promise<any>;
  updateStatus: (id: string, data: { message: string }) => Promise<any>;
  deleteStatus: (id: string) => Promise<any>;
  setCreateError: (error: string) => void;
  setEditError: (error: string) => void;
  setCreateLoading: (loading: boolean) => void;
  setEditLoading: (loading: boolean) => void;
  setDeleteLoading: (loading: boolean) => void;
  closeCreateModal: () => void;
  closeEditModal: () => void;
  closeDeleteModal: () => void;
}

/**
 * Custom hook for handling form submissions and validation
 */
export function useStatusForm({
  statuses,
  selectedStatus,
  customMessage,
  editingStatus,
  createStatus,
  updateStatus,
  deleteStatus,
  setCreateError,
  setEditError,
  setCreateLoading,
  setEditLoading,
  setDeleteLoading,
  closeCreateModal,
  closeEditModal,
  closeDeleteModal,
}: UseStatusFormProps) {
  
  /**
   * Get available status options (excluding already created ones)
   */
  const availableStatusOptions = statusOptions.filter(option =>
    !statuses?.some((status) => status.name === option.value)
  );

  /**
   * Handle creating a new delivery status
   */
  const handleCreate = async () => {
    if (!selectedStatus || !customMessage.trim()) {
      setCreateError("Please select a status and enter a message");
      return;
    }

    // Check if status already exists
    const existingStatus = statuses?.find((status) => status.name === selectedStatus);
    if (existingStatus) {
      setCreateError(
        `A message for "${
          statusDisplayNames[selectedStatus as keyof typeof statusDisplayNames]
        }" status already exists. Please edit the existing entry instead.`
      );
      return;
    }

    setCreateError(""); // Clear previous errors
    setCreateLoading(true);

    try {
      await createStatus({
        name: selectedStatus,
        displayName: statusDisplayNames[selectedStatus as keyof typeof statusDisplayNames],
        message: customMessage.trim(),
        isActive: true,
      });

      closeCreateModal();
    } catch (err: any) {
      console.error("Failed to create status:", err);
      setCreateError(err.message || "Failed to create status. Please try again.");
    } finally {
      setCreateLoading(false);
    }
  };

  /**
   * Handle updating an existing delivery status
   */
  const handleUpdate = async () => {
    if (!editingStatus || !customMessage.trim()) {
      setEditError("Please enter a message");
      return;
    }

    setEditError(""); // Clear previous errors
    setEditLoading(true);

    try {
      await updateStatus(editingStatus.id, {
        message: customMessage.trim(),
      });

      closeEditModal();
    } catch (err: any) {
      console.error("Failed to update status:", err);
      setEditError(err.message || "Failed to update status. Please try again.");
    } finally {
      setEditLoading(false);
    }
  };

  /**
   * Handle deleting a delivery status
   */
  const handleDelete = async (statusToDelete: Status) => {
    setDeleteLoading(true);
    try {
      await deleteStatus(statusToDelete.id);
      closeDeleteModal();
    } catch (err) {
      console.error("Failed to delete status:", err);
      // TODO: Show user-friendly error message
    } finally {
      setDeleteLoading(false);
    }
  };

  return {
    availableStatusOptions,
    handleCreate,
    handleUpdate,
    handleDelete,
  };
}