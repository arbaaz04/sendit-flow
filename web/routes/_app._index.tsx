import React from "react";
import { DashboardLayout } from "../components/DashboardLayout";
import { StatusFormModal } from "../components/StatusFormModal";
import { DeleteConfirmationModal } from "../components/DeleteConfirmationModal";
import { useDeliveryStatus } from "../hooks/useDeliveryStatus";
import { useModalState } from "../hooks/useModalState";
import { useStatusForm } from "../hooks/useStatusForm";

/**
 * SendIt Flow - Main Dashboard
 * Professional delivery status management interface for WhatsApp notifications
 */
export default function Index() {
  const {
    statuses,
    fetching,
    error,
    isDeliveryStatusAvailable,
    createStatus,
    updateStatus,
    toggleStatus,
    deleteStatus,
  } = useDeliveryStatus();

  const {
    showCreateModal,
    showEditModal,
    showDeleteModal,
    selectedStatus,
    customMessage,
    editingStatus,
    deletingStatus,
    createError,
    editError,
    createLoading,
    editLoading,
    deleteLoading,
    openCreateModal,
    openEditModal,
    openDeleteModal,
    closeCreateModal,
    closeEditModal,
    closeDeleteModal,
    setSelectedStatus,
    setCustomMessage,
    setCreateError,
    setEditError,
    setCreateLoading,
    setEditLoading,
    setDeleteLoading,
  } = useModalState();

  const { availableStatusOptions, handleCreate, handleUpdate, handleDelete } =
    useStatusForm({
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
    });

  const handleToggle = async (id: string, isActive: boolean) => {
    try {
      await toggleStatus(id, isActive);
    } catch (error) {
      console.error("Failed to toggle status:", error);
    }
  };

  return (
    <>
      <DashboardLayout
        title="SenditFlow Dashboard"
        subtitle="Create custom Shopify Flows based on Sendit Delivery Statuses"
        statuses={statuses}
        loading={fetching}
        error={error}
        isApiAvailable={isDeliveryStatusAvailable}
        onCreateClick={openCreateModal}
        onEditStatus={openEditModal}
        onDeleteStatus={openDeleteModal}
        onToggleStatus={handleToggle}
      />

      <StatusFormModal
        open={showCreateModal}
        mode="create"
        selectedStatus={selectedStatus}
        customMessage={customMessage}
        error={createError}
        loading={createLoading}
        availableStatusOptions={availableStatusOptions}
        onClose={closeCreateModal}
        onSubmit={handleCreate}
        onStatusChange={setSelectedStatus}
        onMessageChange={setCustomMessage}
      />

      <StatusFormModal
        open={showEditModal}
        mode="edit"
        selectedStatus={selectedStatus}
        customMessage={customMessage}
        error={editError}
        loading={editLoading}
        editingStatusDisplayName={editingStatus?.displayName}
        onClose={closeEditModal}
        onSubmit={handleUpdate}
        onStatusChange={setSelectedStatus}
        onMessageChange={setCustomMessage}
      />

      <DeleteConfirmationModal
        open={showDeleteModal}
        statusDisplayName={deletingStatus?.displayName || ""}
        loading={deleteLoading}
        onClose={closeDeleteModal}
        onConfirm={() => deletingStatus && handleDelete(deletingStatus)}
      />
    </>
  );
}
